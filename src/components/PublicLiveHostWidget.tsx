import { useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { runEnterpriseMultiAgentHost } from '../lib/agents/enterpriseHostAgent';
import { PixarMenuIcon } from './PixarMenuIcon';
import {
  DEFAULT_PAYMENT_CHANNEL_TEMPLATES,
  DEFAULT_PRICING_PLANS,
  type PricingPlan,
} from '../lib/pricing';
import type { WebsiteSection } from '../lib/websiteCms';

interface Props {
  pricingPlans: PricingPlan[];
  websiteSections: WebsiteSection[];
}

interface WidgetMessage {
  id: string;
  role: 'visitor' | 'host';
  text: string;
  requiresHuman?: boolean;
  suggestInquiry?: boolean;
  engine?: string;
}

const QUICK_PROMPTS = [
  'Berapa biaya paket Sekolah (Dashboard Sekolah + Aplikasi User APK) untuk 160 kursi?',
  'Bagaimana cara mendapatkan installer Aplikasi User (APK) HP & aktivasi Trial?',
  'Apa saja materi PAUD–SMA dan bagaimana Kak Nara & Kak Raka membantu anak?',
  'Kami ingin tanya kontrak MoU / penawaran khusus sekolah.',
];

export function PublicLiveHostWidget({ pricingPlans, websiteSections }: Props) {
  const [open, setOpen] = useState(false);
  const [visitorName, setVisitorName] = useState('');
  const [visitorOrg, setVisitorOrg] = useState('');
  const [visitorContact, setVisitorContact] = useState('');
  const [showProfileForm, setShowProfileForm] = useState(false);
  const [sessionId, setSessionId] = useState<string | undefined>(undefined);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<WidgetMessage[]>([
    {
      id: 'w-init',
      role: 'host',
      text: 'Halo! Saya Sinta, Live Host Jarimatika 3D. Silakan tanya soal kurikulum 3D PAUD–SMA, pengiriman installer Aplikasi User (APK) khusus HP, atau paket bundling Dashboard Sekolah + APK!',
      suggestInquiry: true,
    },
  ]);

  async function sendQuestion(qOverride?: string) {
    const q = (qOverride ?? input).trim();
    if (!q || sending) return;
    if (!qOverride) setInput('');

    const visitorMsg: WidgetMessage = {
      id: `w-v-${Date.now()}`,
      role: 'visitor',
      text: q,
    };
    setMessages((prev) => [...prev, visitorMsg]);
    setSending(true);

    const activePlans = pricingPlans.length ? pricingPlans : DEFAULT_PRICING_PLANS;
    const isSchool =
      visitorOrg.trim().length > 0 ||
      /\b(sekolah|sd|smp|sma|paud|tk|yayasan|bos|guru|kepala sekolah|mou|sim sekolah)\b/i.test(q);

    // 1. Run local multi-agent engine first for instant verified numbers & HITL escalation detection
    const localReply = runEnterpriseMultiAgentHost(q, {
      clientName: visitorName.trim() || 'Pengunjung Website',
      clientOrg: visitorOrg.trim() || 'Pengunjung Website',
      clientType: isSchool ? 'school' : 'personal',
      pricingPlans: activePlans,
      paymentChannels: DEFAULT_PAYMENT_CHANNEL_TEMPLATES,
      websiteSections,
      dynamicModules: [],
      knowledgeBase: [],
    });

    let finalReplyText = localReply.text;
    let finalEngine = 'jarimatika-live-host';
    let escalationSynced = false;

    // 2. Sync to Supabase Edge Function -> persists Enterprise Session + HITL Escalation + optional Cloud LLM & Webhook Alert
    try {
      const contactTrim = visitorContact.trim();
      const leadEmail = contactTrim.includes('@') ? contactTrim : '';
      const leadPhone = !contactTrim.includes('@') ? contactTrim : '';

      const { data } = await supabase.functions.invoke('ai-companion', {
        body: {
          mode: 'public_live_host',
          question: q,
          sessionId,
          leadName: visitorName.trim() || 'Pengunjung Website',
          leadOrg: visitorOrg.trim() || 'Pengunjung Website',
          leadEmail,
          leadPhone,
          leadType: isSchool ? 'school' : 'personal',
          answerPreview: localReply.text,
          requiresHuman: localReply.requiresHuman,
          escalationCategory: localReply.escalationCategory,
          escalationPriority: localReply.priority,
          escalationReason: localReply.aiReason,
          aiDraftReply: localReply.aiDraftReply,
          recommendedPlanCode: localReply.recommendedPlanCode,
        },
      });

      if (data?.sessionId) setSessionId(String(data.sessionId));
      if (data?.text) finalReplyText = String(data.text);
      if (data?.engine) finalEngine = String(data.engine);
      if (data?.escalationCreated) escalationSynced = true;
    } catch {
      // Offline/sandbox fallback already uses localReply smoothly
    } finally {
      setSending(false);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `w-h-${Date.now() + 1}`,
        role: 'host',
        text:
          localReply.requiresHuman && escalationSynced
            ? `${finalReplyText}\n\n✅ Tiket eskalasi Anda telah masuk ke tim Manajemen Jarimatika 3D.`
            : finalReplyText,
        requiresHuman: localReply.requiresHuman,
        suggestInquiry: !localReply.requiresHuman,
        engine: finalEngine,
      },
    ]);
  }

  return (
    <div className="no-print fixed right-4 bottom-4 z-50 sm:right-6 sm:bottom-6">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex items-center gap-2.5 rounded-full border border-[#5eead4]/40 bg-[#141414]/95 px-4 py-2.5 text-xs font-extrabold text-white shadow-onetel backdrop-blur transition hover:border-[#d54ab6] hover:bg-[#1f1f1f]"
        >
          <PixarMenuIcon name="sinta" size={30} className="rounded-full" alt="Sinta Live Host" />
          <span>Tanya Sinta · Live Host AI</span>
        </button>
      ) : (
        <div className="flex h-[510px] w-[min(370px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#161616] shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-[#231827] to-[#132422] px-4 py-3">
            <div className="flex items-center gap-2.5">
              <PixarMenuIcon name="sinta" size={34} className="rounded-full" alt="Sinta Live Host" />
              <div>
                <p className="text-xs font-extrabold text-white">Sinta · Live Host Jarimatika 3D</p>
                <p className="text-[10px] text-[#5eead4]">
                  Multi-Agen Produk · Harga BOS · Eskalasi Manajemen
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowProfileForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[10px] font-semibold text-neutral-200 hover:bg-white/20"
              >
                <PixarMenuIcon name="contact" size={14} className="rounded" />
                <span>{showProfileForm ? 'Tutup Info' : 'Isi Kontak'}</span>
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-xs font-bold text-white hover:bg-[#d54ab6]"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Optional Lead Identity Card */}
          {showProfileForm && (
            <div className="space-y-1.5 border-b border-white/10 bg-[#101010] p-3 text-[11px]">
              <input
                value={visitorName}
                onChange={(e) => setVisitorName(e.target.value)}
                placeholder="Nama Anda / Kepala Sekolah"
                className="w-full rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-white outline-none focus:border-[#5eead4]"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  value={visitorOrg}
                  onChange={(e) => setVisitorOrg(e.target.value)}
                  placeholder="Sekolah / Yayasan / Umum"
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-white outline-none focus:border-[#5eead4]"
                />
                <input
                  value={visitorContact}
                  onChange={(e) => setVisitorContact(e.target.value)}
                  placeholder="No. WA atau Email"
                  className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-white outline-none focus:border-[#5eead4]"
                />
              </div>
            </div>
          )}

          {/* Messages */}
          <div className="thin-scroll flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-2xl p-3 ${
                  m.role === 'visitor'
                    ? 'ml-auto max-w-[85%] bg-[#d54ab6]/25 text-white'
                    : m.requiresHuman
                      ? 'mr-auto max-w-[92%] border border-amber-400/35 bg-amber-500/10 text-amber-50'
                      : 'mr-auto max-w-[92%] border border-white/10 bg-white/[0.05] text-neutral-100'
                }`}
              >
                <p className="whitespace-pre-line leading-relaxed">{m.text}</p>
                {m.suggestInquiry && m.role === 'host' && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-white/10 pt-2">
                    <a
                      href="#kontak"
                      onClick={() => setOpen(false)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#d54ab6] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#e160c4]"
                    >
                      <PixarMenuIcon name="apk" size={13} className="rounded" />
                      <span>Minta Installer APK</span>
                    </a>
                    <a
                      href="#harga"
                      onClick={() => setOpen(false)}
                      className="inline-flex items-center gap-1 rounded-full border border-white/20 px-2.5 py-1 text-[10px] font-semibold text-[#5eead4]"
                    >
                      <PixarMenuIcon name="price" size={13} className="rounded" />
                      <span>Lihat Paket Harga</span>
                    </a>
                  </div>
                )}
              </div>
            ))}
            {sending && (
              <div className="mr-auto rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] text-[#5eead4]">
                Sinta sedang menyusun jawaban…
              </div>
            )}
          </div>

          {/* Quick Question Chips */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-white/10 bg-[#121212] px-3 py-2">
            {QUICK_PROMPTS.map((qp) => (
              <button
                key={qp}
                type="button"
                onClick={() => void sendQuestion(qp)}
                className="shrink-0 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[10px] text-neutral-200 hover:border-[#5eead4] hover:text-[#5eead4]"
              >
                {qp.slice(0, 32)}…
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion();
            }}
            className="flex gap-2 border-t border-white/10 bg-[#141414] p-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Tulis pertanyaan Anda…"
              className="flex-1 rounded-full border border-white/20 bg-white/[0.05] px-3.5 py-2 text-xs text-white placeholder-[#888] outline-none focus:border-[#009988]"
            />
            <button
              type="submit"
              disabled={sending}
              className="rounded-full bg-[#009988] px-4 py-2 text-xs font-bold text-white hover:bg-[#00b39f] disabled:opacity-60"
            >
              Kirim
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
