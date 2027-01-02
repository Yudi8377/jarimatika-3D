-- ============================================================================
-- 0015_enterprise_live_host_proposals.sql
-- Enterprise Multi-Agent Live Host Sessions, Human-in-the-Loop (HITL)
-- Escalation Queue, and Formal Proposal & RAB Generator Persistence.
-- ============================================================================

-- 1. Live Host Client Sessions
CREATE TABLE IF NOT EXISTS public.enterprise_host_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name text NOT NULL DEFAULT '',
  client_org text NOT NULL DEFAULT '',
  client_email text NOT NULL DEFAULT '',
  client_phone text NOT NULL DEFAULT '',
  client_type text NOT NULL DEFAULT 'school' CHECK (
    client_type IN ('school', 'yayasan', 'bimbel', 'personal', 'partner')
  ),
  inquiry_id uuid REFERENCES public.website_inquiries(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'ai_active' CHECK (
    status IN ('ai_active', 'needs_human', 'human_resolved', 'closed')
  ),
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  recommended_plan_code text NOT NULL DEFAULT '',
  last_agent_summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Human-in-the-Loop Escalation Queue
CREATE TABLE IF NOT EXISTS public.enterprise_escalations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid REFERENCES public.enterprise_host_sessions(id) ON DELETE CASCADE,
  inquiry_id uuid REFERENCES public.website_inquiries(id) ON DELETE SET NULL,
  client_name text NOT NULL DEFAULT '',
  client_org text NOT NULL DEFAULT '',
  client_contact text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'custom_pricing' CHECK (
    category IN (
      'custom_pricing',
      'payment_terms',
      'custom_feature',
      'legal_mou',
      'complaint_sla',
      'strategic_partnership',
      'other'
    )
  ),
  client_question text NOT NULL,
  ai_reason text NOT NULL DEFAULT '',
  ai_draft_reply text NOT NULL DEFAULT '',
  human_decision text NOT NULL DEFAULT '',
  human_reply text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT 'high' CHECK (priority IN ('normal', 'high', 'urgent')),
  status text NOT NULL DEFAULT 'pending_human' CHECK (
    status IN ('pending_human', 'in_review', 'answered', 'dismissed')
  ),
  assigned_to text NOT NULL DEFAULT '',
  resolved_by text NOT NULL DEFAULT '',
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Formal Proposals & RAB Generator Records
CREATE TABLE IF NOT EXISTS public.enterprise_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_no text UNIQUE NOT NULL,
  title text NOT NULL,
  client_name text NOT NULL,
  client_org text NOT NULL,
  client_email text NOT NULL DEFAULT '',
  client_phone text NOT NULL DEFAULT '',
  client_npsn text NOT NULL DEFAULT '',
  client_city text NOT NULL DEFAULT '',
  account_type text NOT NULL DEFAULT 'school' CHECK (account_type IN ('school', 'personal')),
  plan_code text NOT NULL,
  selected_levels text[] NOT NULL DEFAULT ARRAY['sd']::text[],
  student_seats int NOT NULL DEFAULT 100,
  teacher_seats int NOT NULL DEFAULT 10,
  duration_years int NOT NULL DEFAULT 1,
  payment_scheme text NOT NULL DEFAULT 'school_dp50',
  include_ppn boolean NOT NULL DEFAULT true,
  discount_percent numeric(5,2) NOT NULL DEFAULT 0,
  rab_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  dpp_idr bigint NOT NULL DEFAULT 0,
  ppn_11_idr bigint NOT NULL DEFAULT 0,
  total_idr bigint NOT NULL DEFAULT 0,
  estimated_cost_idr bigint NOT NULL DEFAULT 0,
  net_margin_idr bigint NOT NULL DEFAULT 0,
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Draft' CHECK (
    status IN ('Draft', 'Sent', 'Negotiation', 'Approved', 'Converted')
  ),
  requires_human_approval boolean NOT NULL DEFAULT false,
  valid_until date NOT NULL DEFAULT (current_date + 30),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Row Level Security: Enterprise Admin Only
ALTER TABLE public.enterprise_host_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enterprise_escalations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enterprise_proposals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enterprise admin manage host sessions" ON public.enterprise_host_sessions;
CREATE POLICY "Enterprise admin manage host sessions"
  ON public.enterprise_host_sessions FOR ALL
  USING (public.is_enterprise_admin())
  WITH CHECK (public.is_enterprise_admin());

DROP POLICY IF EXISTS "Enterprise admin manage escalations" ON public.enterprise_escalations;
CREATE POLICY "Enterprise admin manage escalations"
  ON public.enterprise_escalations FOR ALL
  USING (public.is_enterprise_admin())
  WITH CHECK (public.is_enterprise_admin());

DROP POLICY IF EXISTS "Enterprise admin manage proposals" ON public.enterprise_proposals;
CREATE POLICY "Enterprise admin manage proposals"
  ON public.enterprise_proposals FOR ALL
  USING (public.is_enterprise_admin())
  WITH CHECK (public.is_enterprise_admin());

-- Helpful indexes
CREATE INDEX IF NOT EXISTS idx_enterprise_host_sessions_status
  ON public.enterprise_host_sessions (status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_enterprise_escalations_status
  ON public.enterprise_escalations (status, priority, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enterprise_proposals_status
  ON public.enterprise_proposals (status, created_at DESC);

-- Seed 1 realistic initial Live Host session, HITL escalation, and Sample Proposal
INSERT INTO public.enterprise_host_sessions (
  id,
  client_name,
  client_org,
  client_email,
  client_phone,
  client_type,
  status,
  recommended_plan_code,
  last_agent_summary,
  messages
)
VALUES (
  '11111111-2222-4333-8444-555555555501',
  'Drs. H. Ahmad Fauzi, M.Pd',
  'Yayasan Pendidikan Al-Hikmah Jawa Timur',
  'pengadaan@alhikmah-jatim.sch.id',
  '0812-3400-8899',
  'yayasan',
  'needs_human',
  'school_enterprise',
  'Eskalasi Human Approval: permintaan diskon multi-tahun 25% & termin pencairan dana BOS triwulan untuk 650 kursi (SD–SMA).',
  '[
    {
      "id": "msg-seed-1",
      "role": "client",
      "senderLabel": "Drs. H. Ahmad Fauzi, M.Pd",
      "text": "Halo, kami dari Yayasan Al-Hikmah berencana berlangganan Jarimatika 3D untuk 650 kursi SD, SMP, dan SMA. Apakah tersedia integrasi rapor A4 ber-Kop Yayasan?",
      "timestamp": "2026-12-29T07:30:00Z"
    },
    {
      "id": "msg-seed-2",
      "role": "ai_host",
      "senderLabel": "Sinta · Live Host Multi-Agen AI",
      "text": "Selamat datang Bapak Ahmad Fauzi dari Yayasan Al-Hikmah! Untuk 650 kursi lintas SD–SMA, paket paling hemat adalah Yayasan / Dinas Multi-Sekolah (Rp 72.000/kursi/tahun atau Rp 6.000/kursi/bulan, min. 500 kursi). SIM Sekolah kami sudah dilengkapi Pengaturan Kop Yayasan/Sekolah, Logo, NPSN, KKM, Kurikulum Terstruktur per jenjang, serta Cetak Rapor PDF A4 resmi.",
      "traces": [
        {"agent": "Agen Produk & Kurikulum", "summary": "Menjelaskan fitur SIM Sekolah, Kop Yayasan, & Cetak Rapor PDF A4"},
        {"agent": "Agen Harga & BOS", "summary": "Rekomendasi Paket Yayasan 650 kursi: DPP Rp 46.800.000 + PPN 11% Rp 5.148.000 = Rp 51.948.000/tahun"}
      ],
      "timestamp": "2026-12-29T07:30:05Z"
    },
    {
      "id": "msg-seed-3",
      "role": "client",
      "senderLabel": "Drs. H. Ahmad Fauzi, M.Pd",
      "text": "Jika kami kontrak langsung 2 tahun dan minta diskon khusus 25% serta pembayaran menunggu pencairan BOS tahap 2 tanpa DP dulu, apakah bisa disetujui?",
      "timestamp": "2026-12-29T07:35:00Z"
    },
    {
      "id": "msg-seed-4",
      "role": "ai_host",
      "senderLabel": "Sinta · Gatekeeper Eskalasi Manusia",
      "text": "Terima kasih atas rencana komitmen 2 tahun Yayasan Al-Hikmah. Karena permintaan diskon khusus 25% dan skema pembayaran tanpa DP menunggu pencairan BOS tahap 2 berada di luar kebijakan standar (DP 50% / NET-30), pertanyaan ini telah saya teruskan ke Tim Manajemen & Direktur untuk keputusan resmi. Admin kami akan segera membalas dengan skema terbaik.",
      "requiresHuman": true,
      "traces": [
        {"agent": "Agen Harga & BOS", "summary": "Menghitung dampak diskon 25% (DPP turun menjadi Rp 35,1 jt/thn) & mengecek margin bersih COGS AI"},
        {"agent": "Agen Eskalasi HITL", "summary": "Deteksi: custom_pricing + payment_terms -> diteruskan ke Manajemen Manusia"}
      ],
      "timestamp": "2026-12-29T07:35:08Z"
    }
  ]'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.enterprise_escalations (
  id,
  session_id,
  client_name,
  client_org,
  client_contact,
  category,
  client_question,
  ai_reason,
  ai_draft_reply,
  priority,
  status,
  assigned_to
)
VALUES (
  '22222222-3333-4444-8555-666666666601',
  '11111111-2222-4333-8444-555555555501',
  'Drs. H. Ahmad Fauzi, M.Pd',
  'Yayasan Pendidikan Al-Hikmah Jawa Timur',
  'pengadaan@alhikmah-jatim.sch.id · 0812-3400-8899',
  'custom_pricing',
  'Jika kami kontrak langsung 2 tahun dan minta diskon khusus 25% serta pembayaran menunggu pencairan BOS tahap 2 tanpa DP dulu, apakah bisa disetujui?',
  'Membutuhkan otorisasi Manajemen: diskon 25% melebihi batas standar (maks 10%) serta pengecualian syarat DP 50% menjadi termin cair BOS.',
  'Yth. Bapak Ahmad Fauzi (Yayasan Al-Hikmah), terima kasih atas kepercayaannya. Setelah tinjauan manajemen untuk 650 kursi kontrak 2 tahun, kami dapat menyetujui diskon khusus multi-tahun sebesar 15% (atau 20% dengan pembayaran lunas termin pertama) serta fasilitas SPK resmi menunggu pencairan BOS Tahap 2 dengan surat pernyataan resmi yayasan. Apakah berkenan kami terbitkan draf Proposal & RAB final?',
  'urgent',
  'pending_human',
  'Direktur & Finance Lead'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.enterprise_proposals (
  proposal_no,
  title,
  client_name,
  client_org,
  client_email,
  client_phone,
  client_npsn,
  client_city,
  account_type,
  plan_code,
  selected_levels,
  student_seats,
  teacher_seats,
  duration_years,
  payment_scheme,
  include_ppn,
  discount_percent,
  rab_items,
  dpp_idr,
  ppn_11_idr,
  total_idr,
  estimated_cost_idr,
  net_margin_idr,
  notes,
  status,
  requires_human_approval
)
VALUES (
  'PROP/JRM/2026/001',
  'Proposal Implementasi Jarimatika 3D & SIM Pembelajaran Matematika (160 Kursi)',
  'Ibu Sari Wijayanti (Kepala Sekolah)',
  'SDN 01 Mojokerto',
  'kepsek@sdn01mojokerto.sch.id',
  '0813-5500-1122',
  '20534101',
  'Kota Mojokerto, Jawa Timur',
  'school',
  'school_flat',
  ARRAY['paud', 'sd']::text[],
  150,
  10,
  1,
  'school_dp50',
  true,
  0,
  '[
    {"id":"rab-1","name":"Lisensi Paket Sekolah Flat Jarimatika 3D (150 Siswa + 10 Guru)","spec":"Akses APK Tangan 3D, Audio Kak Nara/Raka, & Portal SIM Sekolah (/school/) 12 bulan","qty":1,"unit":"Paket/Tahun","unitPrice":12000000,"bosAccount":"5.1.02.01 Belanja Jasa Pendidikan / Platform Digital BOS"},
    {"id":"rab-2","name":"Setup Awal Kop Surat Sekolah, Master Roster & Pelatihan Guru Online (1x)","spec":"Konfigurasi NPSN, kelas, & bimbingan teknis guru Matematika","qty":1,"unit":"Sesi","unitPrice":0,"bosAccount":"Bundled Gratis"}
  ]'::jsonb,
  12000000,
  1320000,
  13320000,
  1920000,
  10080000,
  'Faktur resmi BOS tersedia; skema DP 50% saat aktivasi lisensi dan pelunasan 50% NET-30.',
  'Sent',
  false
)
ON CONFLICT (proposal_no) DO NOTHING;
