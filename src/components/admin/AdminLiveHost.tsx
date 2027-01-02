import { useEffect, useMemo, useState } from 'react';
import {
  buildEnterpriseKnowledgeCatalog,
  runEnterpriseMultiAgentHost,
} from '../../lib/agents/enterpriseHostAgent';
import type { DynamicCurriculumModule } from '../../lib/agents/curriculumUpdaterAgent';
import type { KnowledgeEntry } from '../../lib/agents/knowledgeBase';
import { voiceDirector } from '../../lib/agents/voiceDirector';
import { supabase } from '../../lib/supabaseClient';
import {
  buildConversionPlaybook,
  playbookLeadToCRM,
  type ConversionPlaybookLead,
  type PlaybookSegment,
} from '../../lib/conversionPlaybook';
import { formatIDR } from '../../lib/rbac';
import type {
  AdminUserAccount,
  CRMAccount,
  EnterpriseEscalation,
  EnterpriseHostSession,
  EnterpriseRuntimeSettings,
  HostChatMessage,
  LicenseRecord,
  PaymentChannel,
  PricingPlan,
  WebsiteInquiry,
  WebsiteSection,
} from '../../lib/enterpriseStore';

export interface HostProposalPrefill {
  clientName: string;
  clientOrg: string;
  clientEmail: string;
  clientPhone: string;
  planCode?: string;
  seats?: number;
  levels?: string[];
  notes?: string;
}

interface Props {
  sessions: EnterpriseHostSession[];
  escalations: EnterpriseEscalation[];
  inquiries: WebsiteInquiry[];
  pricingPlans: PricingPlan[];
  paymentChannels: PaymentChannel[];
  websiteSections: WebsiteSection[];
  dynamicModules: DynamicCurriculumModule[];
  knowledgeBase: KnowledgeEntry[];
  users?: AdminUserAccount[];
  licenses?: LicenseRecord[];
  crmAccounts?: CRMAccount[];
  runtimeSettings?: EnterpriseRuntimeSettings;
  isLivePostgres?: boolean;
  adminEmail: string;
  onSaveSession: (session: EnterpriseHostSession) => Promise<void>;
  onCreateEscalation: (
    esc: Omit<EnterpriseEscalation, 'id' | 'created_at'>,
  ) => Promise<EnterpriseEscalation>;
  onResolveEscalation: (
    id: string,
    patch: {
      status: EnterpriseEscalation['status'];
      human_decision: string;
      human_reply: string;
      resolved_by: string;
    },
  ) => Promise<void>;
  onSaveRuntimeSettings?: (settings: EnterpriseRuntimeSettings) => Promise<void>;
  onAddCRMFromPlaybook?: (item: Omit<CRMAccount, 'id' | 'created_at'>) => Promise<void>;
  onCreateProposalFromHost: (prefill: HostProposalPrefill) => void;
  onNotify: (msg: string) => void;
}

const PRESET_QUESTIONS = [
  {
    label: '🏫 Harga & SIM Sekolah (250 Siswa SD)',
    text: 'Kami dari SD berencana berlangganan untuk 250 siswa. Berapa total biaya + PPN 11%, bagaimana termin BOS, dan apa fitur SIM Sekolahnya?',
  },
  {
    label: '🧮 Cakupan Kurikulum & Kejujuran Metode',
    text: 'Apakah semua materi PAUD, SD, SMP, SMA di Jarimatika 3D memakai rumus Jarimatika asli, dan bagaimana peran Kak Nara & Kak Raka?',
  },
  {
    label: '📲 Alur Trial 14 Hari & Instalasi HP',
    text: 'Bagaimana cara sekolah atau orang tua mencoba Trial 14 Hari dan apakah aplikasinya bisa diinstal ke HP Android tanpa Play Store?',
  },
  {
    label: '⚠️ Tes Eskalasi: Diskon 25% & Termin BOS',
    text: 'Kami ingin kontrak 2 tahun dan minta diskon khusus 25% serta pembayaran menunggu pencairan BOS tahap 2 tanpa DP dulu. Apakah disetujui?',
  },
  {
    label: '⚖️ Tes Eskalasi: MoU & Integrasi Dapodik',
    text: 'Apakah bisa buatkan PKS/MoU pengadaan SIPLah dan integrasi API Dapodik plus domain sekolah sendiri (white-label)?',
  },
];

const CATEGORY_LABELS: Record<EnterpriseEscalation['category'], string> = {
  custom_pricing: '💰 Negosiasi Diskon / Harga Khusus',
  payment_terms: '🏦 Termin Khusus / Pengecualian PPN',
  custom_feature: '🛠️ Fitur Custom / White-Label / API',
  legal_mou: '📜 MoU / PKS / Tender LPSE / SIPLah',
  complaint_sla: '🚨 Komplain / Refund / SLA',
  strategic_partnership: '🤝 Kemitraan Strategis / Dinas / CSR',
  other: '📌 Keputusan Manajemen Lainnya',
};

export function AdminLiveHost({
  sessions,
  escalations,
  inquiries,
  pricingPlans,
  paymentChannels,
  websiteSections,
  dynamicModules,
  knowledgeBase,
  users = [],
  licenses = [],
  crmAccounts = [],
  runtimeSettings,
  isLivePostgres = false,
  adminEmail,
  onSaveSession,
  onCreateEscalation,
  onResolveEscalation,
  onSaveRuntimeSettings,
  onAddCRMFromPlaybook,
  onCreateProposalFromHost,
  onNotify,
}: Props) {
  const [subTab, setSubTab] = useState<'host' | 'escalations' | 'playbook' | 'knowledge' | 'settings'>('host');
  const [selectedSessionId, setSelectedSessionId] = useState<string>(sessions[0]?.id || '');
  const [clientInput, setClientInput] = useState('');
  const [speakLiveHost, setSpeakLiveHost] = useState(false);

  // Playbook filter
  const [playbookFilter, setPlaybookFilter] = useState<'all' | PlaybookSegment>('all');

  // Capabilities & Runtime Settings
  const [caps, setCaps] = useState<{
    cloudLlmConfigured: boolean;
    providers: Record<string, boolean>;
    webhookConfigured: boolean;
    webhookSource: string;
  } | null>(null);
  const [capsLoading, setCapsLoading] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [cfgDraft, setCfgDraft] = useState<EnterpriseRuntimeSettings>({
    host_name: runtimeSettings?.host_name || 'Sinta',
    alert_webhook_url: runtimeSettings?.alert_webhook_url || '',
    webhook_provider: runtimeSettings?.webhook_provider || 'auto',
    auto_notify_escalations: runtimeSettings?.auto_notify_escalations ?? true,
    trial_warning_days: runtimeSettings?.trial_warning_days ?? 5,
    churn_inactive_days: runtimeSettings?.churn_inactive_days ?? 14,
  });

  useEffect(() => {
    if (runtimeSettings) {
      setCfgDraft(runtimeSettings);
    }
  }, [runtimeSettings]);

  async function probeCapabilities() {
    setCapsLoading(true);
    try {
      const { data } = await supabase.functions.invoke('ai-companion', {
        body: { mode: 'capabilities' },
      });
      if (data && typeof data.cloudLlmConfigured === 'boolean') {
        setCaps(data);
      }
    } catch {
      // ignore offline
    } finally {
      setCapsLoading(false);
    }
  }

  useEffect(() => {
    if (subTab === 'settings' && !caps) {
      void probeCapabilities();
    }
  }, [subTab]);

  // New Session modal/inline state
  const [showNewSession, setShowNewSession] = useState(false);
  const [newName, setNewName] = useState('');
  const [newOrg, setNewOrg] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newType, setNewType] = useState<EnterpriseHostSession['client_type']>('school');

  // Escalation human editor state
  const [editingEscId, setEditingEscId] = useState<string | null>(null);
  const [humanDecision, setHumanDecision] = useState('');
  const [humanReply, setHumanReply] = useState('');

  // Knowledge filter
  const [knowQuery, setKnowQuery] = useState('');

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === selectedSessionId) ?? sessions[0] ?? null,
    [sessions, selectedSessionId],
  );

  const pendingEscalations = useMemo(
    () => escalations.filter((e) => e.status === 'pending_human' || e.status === 'in_review'),
    [escalations],
  );

  const knowledgeCatalog = useMemo(
    () => buildEnterpriseKnowledgeCatalog(dynamicModules, pricingPlans, knowledgeBase),
    [dynamicModules, pricingPlans, knowledgeBase],
  );

  const filteredKnowledge = useMemo(() => {
    const q = knowQuery.trim().toLowerCase();
    if (!q) return knowledgeCatalog;
    return knowledgeCatalog.filter(
      (k) =>
        k.title.toLowerCase().includes(q) ||
        k.summary.toLowerCase().includes(q) ||
        k.facts.some((f) => f.toLowerCase().includes(q)),
    );
  }, [knowledgeCatalog, knowQuery]);

  const playbookLeads = useMemo(
    () => buildConversionPlaybook(users, licenses, cfgDraft),
    [users, licenses, cfgDraft],
  );

  const visiblePlaybookLeads = useMemo(
    () =>
      playbookFilter === 'all'
        ? playbookLeads
        : playbookLeads.filter((l) => l.segment === playbookFilter),
    [playbookLeads, playbookFilter],
  );

  async function handleStartSessionFromPlaybook(lead: ConversionPlaybookLead) {
    const now = new Date().toISOString();
    const sid =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${String(Date.now()).padStart(12, '0').slice(-12)}`;
    const session: EnterpriseHostSession = {
      id: sid,
      client_name: lead.displayName,
      client_org: lead.organization,
      client_email: '',
      client_phone: '',
      client_type: lead.accountType === 'school' ? 'school' : 'personal',
      status: 'ai_active',
      recommended_plan_code: lead.recommendedPlanCode,
      last_agent_summary: `Sesi outreach otomatis dari Playbook (${lead.segment}): ${lead.reason}`,
      created_at: now,
      updated_at: now,
      messages: [
        {
          id: `msg-pb-${Date.now()}`,
          role: 'ai_host',
          senderLabel: `${cfgDraft.host_name} · Live Host Follow-Up AI`,
          text: lead.whatsappPitch,
          recommendedPlanCode: lead.recommendedPlanCode,
          traces: [
            {
              agent: 'Playbook Konversi & Retensi',
              summary: `${lead.segment} · Skor ${lead.priorityScore} · Est. ARR ${formatIDR(lead.estimatedArrIdr)}`,
            },
          ],
          timestamp: now,
        },
      ],
    };
    await onSaveSession(session);
    setSelectedSessionId(session.id);
    setSubTab('host');
    onNotify(`Draft sapaan Live Host untuk ${lead.displayName} siap disalin / dikirim.`);
  }

  async function handleTestWebhook() {
    setTestingWebhook(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-companion', {
        body: {
          mode: 'test_webhook',
          webhookUrl: cfgDraft.alert_webhook_url,
          testMessage: 'Tes notifikasi HITL Eskalasi dari Jarimatika 3D Enterprise Command Center.',
        },
      });
      if (error) {
        onNotify(`Gagal tes webhook: ${error.message}`);
      } else if (data?.ok) {
        onNotify(`Webhook berhasil terkirim (HTTP ${data.status})!`);
      } else {
        onNotify(data?.error || `Webhook mengembalikan status HTTP ${data?.status || 'gagal'}.`);
      }
    } catch {
      onNotify('Gagal menghubungi Edge Function webhook.');
    } finally {
      setTestingWebhook(false);
    }
  }

  async function handleStartSession(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() && !newOrg.trim()) return;
    const now = new Date().toISOString();
    const newId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${String(Date.now()).padStart(12, '0').slice(-12)}`;
    const created: EnterpriseHostSession = {
      id: newId,
      client_name: newName.trim() || 'Calon Mitra',
      client_org: newOrg.trim() || 'Instansi Pendidikan',
      client_email: newEmail.trim(),
      client_phone: newPhone.trim(),
      client_type: newType,
      status: 'ai_active',
      recommended_plan_code: newType === 'yayasan' ? 'school_enterprise' : 'school_flat',
      last_agent_summary: 'Sesi Live Host baru dibuka — siap melayani pertanyaan program.',
      created_at: now,
      updated_at: now,
      messages: [
        {
          id: `msg-${Date.now()}`,
          role: 'ai_host',
          senderLabel: 'Sinta · Live Host Multi-Agen AI',
          text: `Selamat datang ${newName.trim() || 'Bapak/Ibu'}${newOrg.trim() ? ` dari ${newOrg.trim()}` : ''}! Saya Sinta, Live Host Jarimatika 3D. Silakan ajukan pertanyaan seputar kurikulum 3D PAUD–SMA, SIM Sekolah, Trial 14 Hari, atau simulasi anggaran BOS/RAB.`,
          traces: [
            {
              agent: 'Live Host Conductor',
              summary: 'Membuka sesi konsultasi & memuat 5 domain pengetahuan produk + harga live.',
            },
          ],
          timestamp: now,
        },
      ],
    };
    await onSaveSession(created);
    setSelectedSessionId(created.id);
    setNewName('');
    setNewOrg('');
    setNewEmail('');
    setNewPhone('');
    setShowNewSession(false);
    onNotify(`Sesi Live Host untuk ${created.client_org} siap.`);
  }

  async function handleImportInquiry(inq: WebsiteInquiry) {
    const now = new Date().toISOString();
    const clientMsg = inq.message || 'Halo tim Jarimatika 3D, kami ingin mengetahui informasi program & harga.';
    const reply = runEnterpriseMultiAgentHost(clientMsg, {
      clientName: inq.sender_name || 'Pengunjung Website',
      clientOrg: inq.organization || 'Website Inquiry',
      clientType: inq.inquiry_type === 'school_demo' ? 'school' : 'personal',
      pricingPlans,
      paymentChannels,
      websiteSections,
      dynamicModules,
      knowledgeBase,
    });

    const sessionId =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `00000000-0000-4000-8000-${String(Date.now()).padStart(12, '0').slice(-12)}`;

    const session: EnterpriseHostSession = {
      id: sessionId,
      client_name: inq.sender_name || inq.sender_email,
      client_org: inq.organization || 'Lead Website Umum',
      client_email: inq.sender_email,
      client_phone: '',
      client_type: inq.inquiry_type === 'school_demo' ? 'school' : 'personal',
      inquiry_id: inq.id,
      status: reply.requiresHuman ? 'needs_human' : 'ai_active',
      recommended_plan_code: reply.recommendedPlanCode || 'school_flat',
      last_agent_summary: reply.requiresHuman
        ? `Eskalasi ke Manusia (${reply.escalationCategory})`
        : 'Lead website telah dijawab otomatis oleh Multi-Agen Live Host.',
      created_at: now,
      updated_at: now,
      messages: [
        {
          id: `msg-c-${Date.now()}`,
          role: 'client',
          senderLabel: inq.sender_name || inq.sender_email,
          text: clientMsg,
          timestamp: inq.created_at,
        },
        {
          id: `msg-a-${Date.now() + 1}`,
          role: 'ai_host',
          senderLabel: reply.requiresHuman
            ? 'Sinta · Gatekeeper Eskalasi Manusia'
            : 'Sinta · Live Host Multi-Agen AI',
          text: reply.text,
          requiresHuman: reply.requiresHuman,
          recommendedPlanCode: reply.recommendedPlanCode,
          traces: reply.traces,
          timestamp: now,
        },
      ],
    };

    // Save parent session first so Postgres FK on enterprise_escalations.session_id succeeds
    await onSaveSession(session);

    if (reply.requiresHuman) {
      await onCreateEscalation({
        session_id: sessionId,
        inquiry_id: inq.id,
        client_name: inq.sender_name || inq.sender_email,
        client_org: inq.organization || 'Lead Website',
        client_contact: inq.sender_email,
        category: reply.escalationCategory || 'other',
        client_question: clientMsg,
        ai_reason: reply.aiReason || 'Memerlukan konfirmasi keputusan manusia.',
        ai_draft_reply: reply.aiDraftReply || '',
        human_decision: '',
        human_reply: '',
        priority: reply.priority,
        status: 'pending_human',
        assigned_to: 'Enterprise Admin / Manajemen',
        resolved_by: '',
      });
    }

    setSelectedSessionId(session.id);
    setSubTab('host');
    onNotify('Lead website berhasil diproses oleh Multi-Agen Live Host.');
  }

  async function sendClientMessage(textOverride?: string) {
    const q = (textOverride ?? clientInput).trim();
    if (!q || !activeSession) return;
    if (!textOverride) setClientInput('');

    const now = new Date().toISOString();
    const reply = runEnterpriseMultiAgentHost(q, {
      clientName: activeSession.client_name,
      clientOrg: activeSession.client_org,
      clientType: activeSession.client_type,
      pricingPlans,
      paymentChannels,
      websiteSections,
      dynamicModules,
      knowledgeBase,
    });

    let escalationId: string | undefined;
    if (reply.requiresHuman) {
      const esc = await onCreateEscalation({
        session_id: activeSession.id,
        inquiry_id: activeSession.inquiry_id ?? null,
        client_name: activeSession.client_name,
        client_org: activeSession.client_org,
        client_contact: [activeSession.client_email, activeSession.client_phone]
          .filter(Boolean)
          .join(' · '),
        category: reply.escalationCategory || 'other',
        client_question: q,
        ai_reason: reply.aiReason || 'Membutuhkan keputusan manusia.',
        ai_draft_reply: reply.aiDraftReply || '',
        human_decision: '',
        human_reply: '',
        priority: reply.priority,
        status: 'pending_human',
        assigned_to: 'Direktur / Enterprise Admin',
        resolved_by: '',
      });
      escalationId = esc.id;
      onNotify('Pertanyaan khusus diteruskan ke Antrean Keputusan Manusia (HITL)!');
    }

    const clientMsg: HostChatMessage = {
      id: `msg-c-${Date.now()}`,
      role: 'client',
      senderLabel: activeSession.client_name || 'Klien',
      text: q,
      timestamp: now,
    };

    const aiMsg: HostChatMessage = {
      id: `msg-a-${Date.now() + 1}`,
      role: 'ai_host',
      senderLabel: reply.requiresHuman
        ? 'Sinta · Gatekeeper Eskalasi Manusia'
        : 'Sinta · Live Host Multi-Agen AI',
      text: reply.text,
      requiresHuman: reply.requiresHuman,
      escalationId,
      recommendedPlanCode: reply.recommendedPlanCode,
      traces: reply.traces,
      timestamp: new Date(Date.now() + 300).toISOString(),
    };

    const updated: EnterpriseHostSession = {
      ...activeSession,
      status: reply.requiresHuman ? 'needs_human' : activeSession.status === 'needs_human' ? 'needs_human' : 'ai_active',
      recommended_plan_code: reply.recommendedPlanCode || activeSession.recommended_plan_code,
      last_agent_summary: reply.requiresHuman
        ? `Eskalasi HITL: ${reply.aiReason}`
        : reply.traces.map((t) => t.agent).join(' → '),
      updated_at: now,
      messages: [...activeSession.messages, clientMsg, aiMsg],
    };

    await onSaveSession(updated);

    if (speakLiveHost) {
      const cleanSpeech = reply.text.replace(/\*\*|•|🏫|🧭|🤖|🔐|💳/g, '');
      void voiceDirector.speakPlain(cleanSpeech.slice(0, 600), 'nara', {
        pace: 'normal',
        voiceMode: 'auto',
      });
    }
  }

  async function handleManualEscalateLastMessage() {
    if (!activeSession) return;
    const lastClient = [...activeSession.messages].reverse().find((m) => m.role === 'client');
    if (!lastClient) return;
    const esc = await onCreateEscalation({
      session_id: activeSession.id,
      inquiry_id: activeSession.inquiry_id ?? null,
      client_name: activeSession.client_name,
      client_org: activeSession.client_org,
      client_contact: [activeSession.client_email, activeSession.client_phone]
        .filter(Boolean)
        .join(' · '),
      category: 'other',
      client_question: lastClient.text,
      ai_reason: 'Dieskalasikan secara manual oleh Host/Operator ke Pengambil Keputusan Manusia.',
      ai_draft_reply: `Yth. ${activeSession.client_name} (${activeSession.client_org}), menindaklanjuti pertanyaan Anda: "${lastClient.text}", berikut keputusan resmi tim manajemen kami: ...`,
      human_decision: '',
      human_reply: '',
      priority: 'high',
      status: 'pending_human',
      assigned_to: 'Manajemen / Direktur',
      resolved_by: '',
    });

    await onSaveSession({
      ...activeSession,
      status: 'needs_human',
      last_agent_summary: 'Dieskalasikan manual ke Tim Manajemen Manusia.',
      updated_at: new Date().toISOString(),
      messages: [
        ...activeSession.messages,
        {
          id: `msg-esc-${Date.now()}`,
          role: 'ai_host',
          senderLabel: 'Gatekeeper Eskalasi Manusia',
          text: 'Pertanyaan terakhir telah ditandai & diteruskan secara manual ke Tim Manajemen untuk jawaban resmi.',
          requiresHuman: true,
          escalationId: esc.id,
          timestamp: new Date().toISOString(),
        },
      ],
    });
    onNotify('Tiket eskalasi manual dibuat di tab Antrean Keputusan Manusia.');
  }

  async function submitHumanResolution(esc: EnterpriseEscalation) {
    if (!humanReply.trim()) return;
    await onResolveEscalation(esc.id, {
      status: 'answered',
      human_decision: humanDecision.trim() || 'Disetujui / Dijawab oleh Manajemen',
      human_reply: humanReply.trim(),
      resolved_by: adminEmail,
    });
    setEditingEscId(null);
    setHumanDecision('');
    setHumanReply('');
  }

  function copyToClipboard(text: string, label: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      onNotify(`${label} berhasil disalin ke clipboard.`);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header & KPI Bar */}
      <div className="glass rounded-2xl border border-cyan-400/25 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
              🤖 4-Agen Komersial · Produk · Harga/BOS · Eskalasi HITL · Live Host
            </span>
            <h2 className="mt-1.5 text-xl font-extrabold text-white">
              Multi-Agen AI Live Host Klien &amp; Eskalasi Keputusan Manusia
            </h2>
            <p className="mt-0.5 text-xs text-slate-300">
              Menjawab pertanyaan klien seputar seluruh pengetahuan produk Jarimatika 3D, menghitung
              estimasi paket &amp; BOS, lalu otomatis meneruskan pertanyaan khusus (diskon, termin
              non-standar, MoU, custom fitur) ke Manusia.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSubTab('host')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                subTab === 'host'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              🎙️ Live Host ({sessions.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('escalations')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                subTab === 'escalations'
                  ? 'bg-amber-400 text-slate-950'
                  : pendingEscalations.length > 0
                    ? 'border border-amber-400/50 bg-amber-500/15 text-amber-200'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              🙋 Keputusan Manusia ({pendingEscalations.length} Antrean)
            </button>
            <button
              type="button"
              onClick={() => setSubTab('knowledge')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                subTab === 'knowledge'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              🧠 Pengetahuan Produk ({knowledgeCatalog.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('playbook')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                subTab === 'playbook'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              🎯 Playbook Trial &amp; Retensi ({playbookLeads.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('settings')}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                subTab === 'settings'
                  ? 'bg-violet-400 text-slate-950'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              ⚙️ AI &amp; Webhook
            </button>
          </div>
        </div>
      </div>

      {/* SUB-TAB 1: LIVE HOST CONSOLE */}
      {subTab === 'host' && (
        <div className="grid gap-5 lg:grid-cols-[290px_1fr]">
          {/* Left Column: Active Sessions + Website Leads Import */}
          <div className="space-y-4">
            <div className="glass rounded-2xl p-4 text-xs">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-bold text-white">Sesi Klien ({sessions.length})</h3>
                <button
                  type="button"
                  onClick={() => setShowNewSession((v) => !v)}
                  className="rounded-lg bg-cyan-500 px-2.5 py-1 font-bold text-slate-950 hover:bg-cyan-400"
                >
                  + Sesi Baru
                </button>
              </div>

              {showNewSession && (
                <form onSubmit={handleStartSession} className="mb-3 space-y-2 rounded-xl border border-cyan-400/30 bg-slate-900/80 p-3">
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nama PIC / Kepala Sekolah"
                    className="w-full rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-white"
                  />
                  <input
                    required
                    value={newOrg}
                    onChange={(e) => setNewOrg(e.target.value)}
                    placeholder="Nama Sekolah / Yayasan / Umum"
                    className="w-full rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-white"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="Email"
                      className="rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-white"
                    />
                    <input
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="WhatsApp"
                      className="rounded-lg border border-slate-600 bg-slate-950 px-2 py-1.5 text-white"
                    />
                  </div>
                  <select
                    value={newType}
                    onChange={(e) => setNewType(e.target.value as EnterpriseHostSession['client_type'])}
                    className="w-full rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-white"
                  >
                    <option value="school">🏫 Sekolah (PAUD/SD/SMP/SMA)</option>
                    <option value="yayasan">🏛️ Yayasan / Dinas Multi-Sekolah</option>
                    <option value="bimbel">📘 Bimbel / Lembaga Mitra</option>
                    <option value="personal">👤 Orang Tua / Personal</option>
                    <option value="partner">🤝 Calon Reseller / Partner</option>
                  </select>
                  <button
                    type="submit"
                    className="w-full rounded-lg bg-emerald-500 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Mulai Live Host →
                  </button>
                </form>
              )}

              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {sessions.map((s) => {
                  const isSel = activeSession?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSessionId(s.id)}
                      className={`w-full rounded-xl border p-3 text-left transition ${
                        isSel
                          ? 'border-cyan-400 bg-cyan-500/15'
                          : 'border-white/10 bg-slate-900/60 hover:bg-white/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="truncate font-bold text-white">{s.client_org || s.client_name}</span>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                            s.status === 'needs_human'
                              ? 'bg-amber-500/25 text-amber-200'
                              : s.status === 'human_resolved'
                                ? 'bg-emerald-500/25 text-emerald-200'
                                : 'bg-cyan-500/20 text-cyan-200'
                          }`}
                        >
                          {s.status === 'needs_human'
                            ? 'Butuh Manusia'
                            : s.status === 'human_resolved'
                              ? 'Dijawab Admin'
                              : 'AI Live'}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">{s.client_name}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Website Inquiries Inbox Bridge */}
            <div className="glass rounded-2xl p-4 text-xs">
              <h3 className="font-bold text-white">📩 Lead Website Siap Dijawab ({inquiries.length})</h3>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Klik 1x untuk dijawab Multi-Agen Live Host &amp; cek eskalasi manusia.
              </p>
              <div className="mt-3 max-h-52 space-y-2 overflow-y-auto pr-1">
                {inquiries.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    Belum ada lead baru dari form Hubungi Kami di Website Umum.
                  </p>
                ) : (
                  inquiries.slice(0, 8).map((inq) => (
                    <div
                      key={inq.id}
                      className="rounded-xl border border-white/10 bg-slate-900/60 p-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-white">
                          {inq.sender_name || inq.sender_email}
                        </span>
                        <button
                          type="button"
                          onClick={() => void handleImportInquiry(inq)}
                          className="shrink-0 rounded bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/35"
                        >
                          Jawab AI →
                        </button>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10px] text-slate-400">
                        {inq.message || inq.inquiry_type}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Live Host Room */}
          {activeSession ? (
            <div className="glass flex flex-col rounded-2xl p-5">
              {/* Session Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-extrabold text-white">
                      {activeSession.client_org || activeSession.client_name}
                    </h3>
                    <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] uppercase text-cyan-200">
                      {activeSession.client_type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    PIC: {activeSession.client_name}
                    {activeSession.client_email ? ` · ${activeSession.client_email}` : ''}
                    {activeSession.client_phone ? ` · ${activeSession.client_phone}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !speakLiveHost;
                      setSpeakLiveHost(next);
                      if (!next) voiceDirector.stop();
                    }}
                    className={`rounded-xl px-3 py-1.5 font-semibold ${
                      speakLiveHost
                        ? 'bg-emerald-500 text-slate-950'
                        : 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    {speakLiveHost ? '🔊 Suara Live Host ON' : '🔇 Suara Host OFF'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onCreateProposalFromHost({
                        clientName: activeSession.client_name,
                        clientOrg: activeSession.client_org,
                        clientEmail: activeSession.client_email,
                        clientPhone: activeSession.client_phone,
                        planCode: activeSession.recommended_plan_code || 'school_flat',
                      })
                    }
                    className="rounded-xl bg-amber-400 px-3.5 py-1.5 font-bold text-slate-950 hover:bg-amber-300"
                  >
                    📄 Buat Proposal &amp; RAB →
                  </button>
                </div>
              </div>

              {activeSession.status === 'needs_human' && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100">
                  <span>
                    🙋 <b>Eskalasi Keputusan Manusia Aktif:</b> Sesi ini menunggu jawaban resmi dari
                    Manajemen / Admin Manusia.
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubTab('escalations')}
                    className="rounded-lg bg-amber-400 px-3 py-1 font-bold text-slate-950 hover:bg-amber-300"
                  >
                    Buka Antrean Keputusan →
                  </button>
                </div>
              )}

              {/* Messages Stream */}
              <div className="thin-scroll my-4 max-h-[430px] flex-1 space-y-3 overflow-y-auto pr-1">
                {activeSession.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-4 text-xs ${
                      m.role === 'client'
                        ? 'ml-auto max-w-[85%] border border-white/10 bg-slate-800/80 text-white'
                        : m.role === 'human_admin'
                          ? 'mr-auto max-w-[92%] border border-emerald-400/40 bg-emerald-950/35 text-emerald-50'
                          : m.requiresHuman
                            ? 'mr-auto max-w-[92%] border border-amber-400/40 bg-amber-950/30 text-amber-50'
                            : 'mr-auto max-w-[92%] border border-cyan-400/25 bg-cyan-950/25 text-slate-100'
                    }`}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-cyan-200">{m.senderLabel}</span>
                      <div className="flex items-center gap-2">
                        {m.role !== 'client' && (
                          <button
                            type="button"
                            onClick={() => copyToClipboard(m.text, 'Balasan Live Host')}
                            className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-slate-200 hover:bg-white/20"
                          >
                            📋 Salin WA/Email
                          </button>
                        )}
                        <span className="text-[10px] text-slate-400">
                          {new Date(m.timestamp).toLocaleTimeString('id-ID', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>

                    <p className="whitespace-pre-line leading-relaxed">{m.text}</p>

                    {m.traces && m.traces.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-2">
                        {m.traces.map((tr, i) => (
                          <span
                            key={i}
                            className="rounded-md bg-black/30 px-2 py-0.5 text-[10px] text-cyan-200/90"
                            title={tr.summary}
                          >
                            ⚡ {tr.agent}: {tr.summary}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Preset Client Questions */}
              <div className="mb-3 flex flex-wrap gap-1.5">
                {PRESET_QUESTIONS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => void sendClientMessage(p.text)}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-slate-200 hover:border-cyan-400/50 hover:bg-cyan-500/15"
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Composer */}
              <div className="flex flex-wrap gap-2">
                <input
                  value={clientInput}
                  onChange={(e) => setClientInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void sendClientMessage();
                    }
                  }}
                  placeholder="Ketik pertanyaan klien (cth: Berapa harga 300 siswa SMP + minta diskon 20%?)"
                  className="min-w-[240px] flex-1 rounded-xl border border-slate-600 bg-slate-900/80 px-3.5 py-2.5 text-xs text-white outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={() => void sendClientMessage()}
                  className="rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-cyan-400"
                >
                  Kirim &amp; Jawab AI →
                </button>
                <button
                  type="button"
                  onClick={() => void handleManualEscalateLastMessage()}
                  title="Teruskan pertanyaan terakhir ke Antrean Keputusan Manusia"
                  className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
                >
                  🙋 Lempar ke Manusia
                </button>
              </div>
            </div>
          ) : (
            <div className="glass grid place-items-center rounded-2xl p-10 text-xs text-slate-400">
              Klik "+ Sesi Baru" atau pilih sesi klien untuk memulai Multi-Agen Live Host.
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: HUMAN-IN-THE-LOOP ESCALATIONS */}
      {subTab === 'escalations' && (
        <div className="space-y-4">
          {escalations.length === 0 ? (
            <div className="glass rounded-2xl p-8 text-center text-xs text-slate-400">
              Belum ada tiket eskalasi ke manusia.
            </div>
          ) : (
            escalations.map((esc) => {
              const isEditing = editingEscId === esc.id;
              return (
                <div
                  key={esc.id}
                  className={`glass rounded-2xl p-5 text-xs ${
                    esc.status === 'pending_human' || esc.status === 'in_review'
                      ? 'border-amber-400/45 bg-amber-950/15'
                      : 'border-emerald-400/25'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            esc.priority === 'urgent'
                              ? 'bg-rose-500/25 text-rose-200'
                              : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {esc.priority}
                        </span>
                        <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-cyan-200">
                          {CATEGORY_LABELS[esc.category] ?? esc.category}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            esc.status === 'answered'
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : 'bg-amber-500/25 text-amber-200'
                          }`}
                        >
                          {esc.status === 'answered' ? '✅ Dijawab Manusia' : '⏳ Menunggu Manusia'}
                        </span>
                      </div>
                      <h3 className="mt-2 text-sm font-extrabold text-white">
                        {esc.client_org} · {esc.client_name}
                      </h3>
                      {esc.client_contact && (
                        <p className="text-[11px] text-slate-400">{esc.client_contact}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onCreateProposalFromHost({
                            clientName: esc.client_name,
                            clientOrg: esc.client_org,
                            clientEmail: esc.client_contact.split('·')[0]?.trim() || '',
                            clientPhone: esc.client_contact.split('·')[1]?.trim() || '',
                            notes: `Tindak lanjut eskalasi: ${esc.client_question}`,
                          })
                        }
                        className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        📄 Buat Proposal &amp; RAB
                      </button>
                      {esc.status !== 'answered' && !isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEscId(esc.id);
                            setHumanDecision(esc.human_decision || 'Disetujui dengan syarat manajemen');
                            setHumanReply(esc.human_reply || esc.ai_draft_reply || '');
                          }}
                          className="rounded-lg bg-emerald-500 px-3.5 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
                        >
                          ✍️ Jawab sebagai Manusia
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 lg:grid-cols-2">
                    <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">
                        Pertanyaan Khusus Klien
                      </p>
                      <p className="mt-1 text-slate-100">{esc.client_question}</p>
                      <p className="mt-2 text-[11px] text-amber-300">
                        ⚡ Alasan Eskalasi AI: {esc.ai_reason}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
                      <p className="text-[10px] font-bold uppercase text-cyan-300">
                        {esc.status === 'answered'
                          ? `Keputusan Final (${esc.resolved_by || 'Admin Manusia'})`
                          : 'Rekomendasi Draf Jawaban AI (Siap Sunting)'}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-slate-200">
                        {esc.status === 'answered' ? esc.human_reply : esc.ai_draft_reply}
                      </p>
                      {esc.status === 'answered' && (
                        <button
                          type="button"
                          onClick={() => copyToClipboard(esc.human_reply, 'Keputusan Final')}
                          className="mt-2 rounded bg-white/10 px-2.5 py-1 text-[10px] text-white hover:bg-white/20"
                        >
                          📋 Salin Jawaban Final ke WA/Email
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditing && (
                    <div className="mt-4 space-y-2.5 rounded-xl border border-emerald-400/35 bg-slate-950/75 p-4">
                      <div>
                        <label className="mb-1 block font-semibold text-emerald-200">
                          Keputusan Internal Manajemen (Audit Trail)
                        </label>
                        <input
                          value={humanDecision}
                          onChange={(e) => setHumanDecision(e.target.value)}
                          placeholder="cth: Setuju diskon 15% untuk kontrak 2 tahun + SPK cair BOS tahap 2"
                          className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-semibold text-emerald-200">
                          Balasan Resmi untuk Klien (Dikirim ke Riwayat Sesi Live Host)
                        </label>
                        <textarea
                          rows={4}
                          value={humanReply}
                          onChange={(e) => setHumanReply(e.target.value)}
                          className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-white"
                        />
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingEscId(null)}
                          className="rounded-lg border border-slate-600 px-3.5 py-1.5 text-slate-300"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={() => void submitHumanResolution(esc)}
                          className="rounded-lg bg-emerald-500 px-4 py-1.5 font-bold text-slate-950 hover:bg-emerald-400"
                        >
                          ✅ Simpan &amp; Kirim Jawaban Manusia →
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* SUB-TAB 3: PRODUCT KNOWLEDGE MAP */}
      {subTab === 'knowledge' && (
        <div className="space-y-4">
          <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
            <div>
              <h3 className="font-bold text-white">
                Peta Pengetahuan Produk Jarimatika 3D yang Tertanam di Otak Live Host
              </h3>
              <p className="text-slate-400">
                Tersinkronisasi langsung dengan `LEVELS`, katalog `pricing_plans`, `payment_channels`,
                modul dinamis, &amp; Brankas AI.
              </p>
            </div>
            <input
              value={knowQuery}
              onChange={(e) => setKnowQuery(e.target.value)}
              placeholder="Cari topik produk / BOS / 3D / KKM…"
              className="rounded-xl border border-slate-600 bg-slate-900 px-3 py-2 text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredKnowledge.map((topic) => (
              <div key={topic.id} className="glass rounded-2xl p-5 text-xs">
                <span className="rounded-full bg-cyan-500/20 px-2.5 py-0.5 text-[10px] font-bold text-cyan-200">
                  {topic.domain}
                </span>
                <h4 className="mt-2 text-base font-extrabold text-white">{topic.title}</h4>
                <p className="mt-1 text-slate-300">{topic.summary}</p>
                <ul className="mt-3 space-y-1.5 border-t border-white/10 pt-3 text-[11px] text-slate-300">
                  {topic.facts.map((fact, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-bold text-emerald-400">✓</span>
                      <span>{fact}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: TRIAL CONVERSION & CHURN RESCUE PLAYBOOK */}
      {subTab === 'playbook' && (
        <div className="space-y-4">
          <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
            <div>
              <h3 className="font-bold text-white">
                🎯 Playbook Konversi Trial 14 Hari, Ekspansi Champion &amp; Churn Rescue
              </h3>
              <p className="text-slate-400">
                Menganalisis {users.length} akun pengguna &amp; {licenses.length} lisensi secara
                otomatis untuk menyiapkan skrip sapaan WhatsApp yang dipersonalisasi.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'all', label: `Semua (${playbookLeads.length})` },
                  {
                    id: 'trial_hot',
                    label: `🔥 Trial Panas (${playbookLeads.filter((l) => l.segment === 'trial_hot').length})`,
                  },
                  {
                    id: 'school_champion',
                    label: `🏆 Champion (${playbookLeads.filter((l) => l.segment === 'school_champion').length})`,
                  },
                  {
                    id: 'churn_rescue',
                    label: `🛟 Rescue Churn (${playbookLeads.filter((l) => l.segment === 'churn_rescue').length})`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setPlaybookFilter(f.id)}
                  className={`rounded-lg px-3 py-1.5 font-bold ${
                    playbookFilter === f.id
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {visiblePlaybookLeads.length === 0 ? (
            <div className="glass rounded-2xl p-8 text-center text-xs text-slate-400">
              Belum ada akun yang masuk kriteria kohort ini.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {visiblePlaybookLeads.map((lead) => {
                const alreadyInCrm = crmAccounts.some(
                  (c) =>
                    c.name.toLowerCase() === lead.organization.toLowerCase() ||
                    c.contact_name.toLowerCase() === lead.displayName.toLowerCase(),
                );
                return (
                  <div key={lead.id} className="glass rounded-2xl p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          lead.segment === 'trial_hot'
                            ? 'bg-amber-500/25 text-amber-200'
                            : lead.segment === 'school_champion'
                              ? 'bg-emerald-500/25 text-emerald-200'
                              : 'bg-rose-500/25 text-rose-200'
                        }`}
                      >
                        {lead.segment === 'trial_hot'
                          ? '🔥 Trial Siap Konversi'
                          : lead.segment === 'school_champion'
                            ? '🏆 Ekspansi Champion'
                            : '🛟 Churn Rescue'}
                      </span>
                      <span className="font-mono text-[11px] font-bold text-cyan-300">
                        Est. ARR {formatIDR(lead.estimatedArrIdr)}
                      </span>
                    </div>

                    <h4 className="mt-2 text-sm font-extrabold text-white">
                      {lead.displayName} · <span className="text-cyan-300">{lead.organization}</span>
                    </h4>
                    <p className="mt-0.5 text-[11px] text-slate-300">{lead.reason}</p>

                    <div className="mt-3 rounded-xl border border-white/10 bg-slate-900/75 p-3 text-[11px] text-slate-200">
                      <p className="mb-1 text-[10px] font-bold uppercase text-emerald-300">
                        Draf Sapaan WhatsApp Siap Kirim:
                      </p>
                      <p className="leading-relaxed">{lead.whatsappPitch}</p>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => copyToClipboard(lead.whatsappPitch, 'Skrip WhatsApp')}
                        className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 font-semibold text-white hover:bg-white/10"
                      >
                        📋 Salin WA
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleStartSessionFromPlaybook(lead)}
                        className="rounded-lg bg-cyan-500 px-3 py-1.5 font-bold text-slate-950 hover:bg-cyan-400"
                      >
                        💬 Buka Live Host
                      </button>
                      {onAddCRMFromPlaybook && !alreadyInCrm && (
                        <button
                          type="button"
                          onClick={async () => {
                            await onAddCRMFromPlaybook(playbookLeadToCRM(lead));
                            onNotify(`${lead.displayName} ditambahkan ke pipeline CRM!`);
                          }}
                          className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-bold text-amber-200 hover:bg-amber-500/25"
                        >
                          🤝 Masuk CRM
                        </button>
                      )}
                      {alreadyInCrm && (
                        <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-300">
                          ✓ Sudah di CRM
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 5: CLOUD LLM CAPABILITIES & WEBHOOK SETTINGS */}
      {subTab === 'settings' && (
        <div className="grid gap-5 lg:grid-cols-2 text-xs">
          {/* Cloud LLM & Webhook Diagnostics */}
          <div className="glass space-y-4 rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">
                🧠 Diagnostik Cloud LLM &amp; Alert Engine
              </h3>
              <button
                type="button"
                disabled={capsLoading}
                onClick={() => void probeCapabilities()}
                className="rounded-lg bg-white/10 px-3 py-1 font-bold text-cyan-200 hover:bg-white/20"
              >
                {capsLoading ? 'Memeriksa…' : '↻ Cek Status Live'}
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/70 p-3">
                <div>
                  <p className="font-bold text-white">Mode Mesin AI Companion &amp; Live Host</p>
                  <p className="text-[11px] text-slate-400">
                    {caps?.cloudLlmConfigured
                      ? 'Cloud LLM aktif untuk bahasa fleksibel; harga, PPN 11%, & gate HITL tetap deterministik.'
                      : 'Berjalan di Zero-Key Multi-Agen Supabase Cloud (aman & cepat tanpa biaya token API).'}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                    caps?.cloudLlmConfigured
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : 'bg-cyan-500/20 text-cyan-200'
                  }`}
                >
                  {caps?.cloudLlmConfigured ? 'Cloud LLM Aktif' : 'Zero-Key Multi-Agen'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { key: 'gemini', label: 'GEMINI_API_KEY' },
                  { key: 'groq', label: 'GROQ_API_KEY' },
                  { key: 'openrouter', label: 'OPENROUTER_API_KEY' },
                  { key: 'openai', label: 'OPENAI_API_KEY' },
                ].map((p) => {
                  const ok = Boolean(caps?.providers?.[p.key]);
                  return (
                    <div
                      key={p.key}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/50 px-3 py-2"
                    >
                      <span className="font-mono text-[11px] text-slate-300">{p.label}</span>
                      <span className={ok ? 'font-bold text-emerald-300' : 'text-slate-500'}>
                        {ok ? '● Terpasang' : '○ Opsional'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3 text-[11px] text-slate-300">
                <b>Catatan Keamanan:</b> Untuk menambah kunci LLM Cloud opsional di masa depan,
                cukup pasang Secret di Supabase Edge Functions (`GEMINI_API_KEY` atau `GROQ_API_KEY`),
                maka Edge Function `ai-companion` v11 otomatis mendeteksinya tanpa redeploy kode.
              </div>
            </div>
          </div>

          {/* Webhook & Playbook Thresholds Form */}
          <div className="glass space-y-3 rounded-2xl p-5">
            <h3 className="text-sm font-extrabold text-white">
              🔔 Pengaturan Webhook Eskalasi HITL &amp; Playbook
            </h3>
            <p className="text-[11px] text-slate-400">
              Setiap pengunjung Website Umum (`/`) yang menanyakan diskon khusus, termin BOS, atau MoU
              akan memicu alert real-time ke Telegram / Discord / Slack / Gateway WhatsApp Anda.
            </p>

            <div>
              <label className="mb-1 block font-semibold text-slate-300">
                URL Webhook Alert (Telegram Bot / Discord / WhatsApp n8n)
              </label>
              <input
                value={cfgDraft.alert_webhook_url}
                onChange={(e) => setCfgDraft({ ...cfgDraft, alert_webhook_url: e.target.value })}
                placeholder="cth: https://api.telegram.org/bot<TOKEN>/sendMessage?chat_id=<CHAT_ID>"
                className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2 font-mono text-[11px] text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-slate-300">Nama Live Host</label>
                <input
                  value={cfgDraft.host_name}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, host_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Peringatan Trial (Hari)</label>
                <input
                  type="number"
                  min={1}
                  max={13}
                  value={cfgDraft.trial_warning_days}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, trial_warning_days: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Ambang Churn (Hari)</label>
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={cfgDraft.churn_inactive_days}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, churn_inactive_days: Number(e.target.value) })
                  }
                  className="w-full rounded-lg border border-slate-600 bg-slate-950 px-2.5 py-1.5 text-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-slate-200">
              <input
                type="checkbox"
                checked={cfgDraft.auto_notify_escalations}
                onChange={(e) =>
                  setCfgDraft({ ...cfgDraft, auto_notify_escalations: e.target.checked })
                }
              />
              Kirim notifikasi webhook otomatis setiap kali ada eskalasi HITL dari Website Umum
            </label>

            <div className="flex flex-wrap gap-2 pt-2">
              {onSaveRuntimeSettings && (
                <button
                  type="button"
                  onClick={() => void onSaveRuntimeSettings(cfgDraft)}
                  className="rounded-xl bg-emerald-500 px-4 py-2 font-bold text-slate-950 hover:bg-emerald-400"
                >
                  💾 Simpan Pengaturan
                </button>
              )}
              <button
                type="button"
                disabled={testingWebhook || !isLivePostgres}
                onClick={() => void handleTestWebhook()}
                className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 py-2 font-bold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
              >
                {testingWebhook ? 'Mengirim…' : '🔔 Tes Kirim Webhook'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
