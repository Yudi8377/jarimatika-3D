-- ============================================================================
-- 0016_enterprise_commercial_suite.sql
-- 1. Public Proposal Online Link + Digital Approval + BOS Bundle Numbers
-- 2. Enterprise Runtime Config (Webhook Alerts, Live Host & Playbook Settings)
-- 3. Secure RPCs: get_public_proposal, approve_public_proposal, convert_proposal_to_billing_order
-- ============================================================================

-- 1. Extend enterprise_proposals with public sharing, digital approval, and BOS bundle doc numbers
ALTER TABLE public.enterprise_proposals
  ADD COLUMN IF NOT EXISTS public_token text UNIQUE NOT NULL DEFAULT md5(random()::text || clock_timestamp()::text || random()::text),
  ADD COLUMN IF NOT EXISTS proforma_no text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS spk_no text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bast_no text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_signed_by text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_signed_role text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS client_signed_at timestamptz,
  ADD COLUMN IF NOT EXISTS client_approval_note text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS converted_order_id uuid;

-- Backfill predictable public token & BOS bundle numbers for existing seeded proposal(s)
UPDATE public.enterprise_proposals
SET
  public_token = CASE
    WHEN proposal_no = 'PROP/JRM/2026/12-001' THEN 'alhikmah-jatim-2026'
    ELSE public_token
  END,
  proforma_no = CASE WHEN proforma_no = '' THEN replace(proposal_no, 'PROP/', 'INV-PF/') ELSE proforma_no END,
  spk_no = CASE WHEN spk_no = '' THEN replace(proposal_no, 'PROP/', 'SPK/') ELSE spk_no END,
  bast_no = CASE WHEN bast_no = '' THEN replace(proposal_no, 'PROP/', 'BAST/') ELSE bast_no END;

-- 2. Enterprise Runtime Config (Admin-protected non-secret operational settings & webhook URL)
CREATE TABLE IF NOT EXISTS public.enterprise_runtime_config (
  config_key text PRIMARY KEY,
  config_value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.enterprise_runtime_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Enterprise admin manage runtime config" ON public.enterprise_runtime_config;
CREATE POLICY "Enterprise admin manage runtime config"
  ON public.enterprise_runtime_config FOR ALL
  USING (public.is_enterprise_admin())
  WITH CHECK (public.is_enterprise_admin());

INSERT INTO public.enterprise_runtime_config (config_key, config_value)
VALUES (
  'live_host_settings',
  jsonb_build_object(
    'host_name', 'Sinta',
    'alert_webhook_url', '',
    'webhook_provider', 'auto',
    'auto_notify_escalations', true,
    'trial_warning_days', 5,
    'churn_inactive_days', 14
  )
)
ON CONFLICT (config_key) DO NOTHING;

-- 3. Public Proposal Read RPC (Strictly omits internal estimated_cost_idr & net_margin_idr)
CREATE OR REPLACE FUNCTION public.get_public_proposal(p_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prop public.enterprise_proposals%ROWTYPE;
  v_channels jsonb;
BEGIN
  SELECT * INTO v_prop
  FROM public.enterprise_proposals
  WHERE public_token = trim(coalesce(p_token, ''))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'channel_code', c.channel_code,
        'channel_name', c.channel_name,
        'provider_type', c.provider_type,
        'account_number', c.account_number,
        'account_holder', c.account_holder,
        'instructions', c.instructions
      )
      ORDER BY c.sort_order ASC
    ),
    '[]'::jsonb
  )
  INTO v_channels
  FROM public.payment_channels c
  WHERE c.is_active = true;

  RETURN jsonb_build_object(
    'id', v_prop.id,
    'public_token', v_prop.public_token,
    'proposal_no', v_prop.proposal_no,
    'proforma_no', CASE WHEN v_prop.proforma_no <> '' THEN v_prop.proforma_no ELSE replace(v_prop.proposal_no, 'PROP/', 'INV-PF/') END,
    'spk_no', CASE WHEN v_prop.spk_no <> '' THEN v_prop.spk_no ELSE replace(v_prop.proposal_no, 'PROP/', 'SPK/') END,
    'bast_no', CASE WHEN v_prop.bast_no <> '' THEN v_prop.bast_no ELSE replace(v_prop.proposal_no, 'PROP/', 'BAST/') END,
    'title', v_prop.title,
    'client_name', v_prop.client_name,
    'client_org', v_prop.client_org,
    'client_email', v_prop.client_email,
    'client_phone', v_prop.client_phone,
    'client_npsn', v_prop.client_npsn,
    'client_city', v_prop.client_city,
    'account_type', v_prop.account_type,
    'plan_code', v_prop.plan_code,
    'selected_levels', v_prop.selected_levels,
    'student_seats', v_prop.student_seats,
    'teacher_seats', v_prop.teacher_seats,
    'duration_years', v_prop.duration_years,
    'payment_scheme', v_prop.payment_scheme,
    'include_ppn', v_prop.include_ppn,
    'discount_percent', v_prop.discount_percent,
    'rab_items', v_prop.rab_items,
    'dpp_idr', v_prop.dpp_idr,
    'ppn_11_idr', v_prop.ppn_11_idr,
    'total_idr', v_prop.total_idr,
    'notes', v_prop.notes,
    'status', v_prop.status,
    'valid_until', v_prop.valid_until,
    'client_signed_by', v_prop.client_signed_by,
    'client_signed_role', v_prop.client_signed_role,
    'client_signed_at', v_prop.client_signed_at,
    'client_approval_note', v_prop.client_approval_note,
    'created_at', v_prop.created_at,
    'payment_channels', v_channels
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_proposal(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_proposal(text) TO anon, authenticated;

-- 4. Public Digital Approval RPC -> Stamps signature + creates Waiting Verification Billing Order + alerts Admin
CREATE OR REPLACE FUNCTION public.approve_public_proposal(
  p_token text,
  p_signer_name text,
  p_signer_role text DEFAULT 'Kepala Sekolah / Penanggung Jawab',
  p_channel_code text DEFAULT 'BCA_TRANSFER',
  p_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prop public.enterprise_proposals%ROWTYPE;
  v_order_id uuid;
  v_invoice_no text;
  v_cycle text;
  v_paid_now bigint;
  v_due bigint;
  v_seats int;
  v_signer text;
  v_role text;
BEGIN
  v_signer := trim(coalesce(p_signer_name, ''));
  v_role := trim(coalesce(p_signer_role, 'Kepala Sekolah / Pimpinan'));

  IF length(v_signer) < 2 THEN
    RAISE EXCEPTION 'Nama penanda tangan wajib diisi.';
  END IF;

  SELECT * INTO v_prop
  FROM public.enterprise_proposals
  WHERE public_token = trim(coalesce(p_token, ''))
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Proposal tidak ditemukan atau tautan tidak valid.';
  END IF;

  v_seats := greatest(1, coalesce(v_prop.student_seats, 0) + coalesce(v_prop.teacher_seats, 0));
  v_cycle := CASE
    WHEN v_prop.account_type = 'personal' THEN 'annual'
    WHEN v_prop.payment_scheme IN ('school_dp50', 'bos_2_termin') THEN 'school_dp50'
    ELSE 'school_full'
  END;

  IF v_cycle = 'school_dp50' THEN
    v_paid_now := round(v_prop.total_idr * 0.5);
    v_due := greatest(0, v_prop.total_idr - v_paid_now);
  ELSE
    v_paid_now := v_prop.total_idr;
    v_due := 0;
  END IF;

  IF v_prop.converted_order_id IS NULL THEN
    v_invoice_no := 'INV-PROP-' || upper(substr(md5(v_prop.id::text || clock_timestamp()::text), 1, 6));
    INSERT INTO public.billing_orders (
      invoice_no,
      user_id,
      buyer_name,
      buyer_email,
      organization,
      account_type,
      education_level,
      selected_levels,
      plan_code,
      billing_cycle,
      seats,
      dpp_idr,
      ppn_11_idr,
      total_billed_idr,
      paid_now_idr,
      receivable_due_idr,
      gateway_fee_idr,
      cogs_ai_reserve_idr,
      sales_commission_idr,
      net_margin_idr,
      channel_code,
      payment_ref,
      status
    )
    VALUES (
      v_invoice_no,
      NULL,
      v_signer,
      coalesce(nullif(v_prop.client_email, ''), 'pengadaan@jarimatika3d.id'),
      v_prop.client_org,
      v_prop.account_type,
      coalesce(v_prop.selected_levels[1], 'sd'),
      v_prop.selected_levels,
      v_prop.plan_code,
      v_cycle,
      v_seats,
      v_prop.dpp_idr,
      v_prop.ppn_11_idr,
      v_prop.total_idr,
      v_paid_now,
      v_due,
      0,
      greatest(0, round(v_prop.estimated_cost_idr * 0.7)),
      greatest(0, round(v_prop.dpp_idr * 0.05)),
      v_prop.net_margin_idr,
      coalesce(nullif(p_channel_code, ''), 'BCA_TRANSFER'),
      'Digital Approval ' || v_prop.proposal_no || ' · ' || v_signer || ' (' || v_role || ')',
      'Waiting Verification'
    )
    RETURNING id INTO v_order_id;
  ELSE
    v_order_id := v_prop.converted_order_id;
    SELECT invoice_no INTO v_invoice_no FROM public.billing_orders WHERE id = v_order_id;
  END IF;

  UPDATE public.enterprise_proposals
  SET
    status = 'Approved',
    client_signed_by = v_signer,
    client_signed_role = v_role,
    client_signed_at = now(),
    client_approval_note = trim(coalesce(p_note, '')),
    converted_order_id = v_order_id,
    updated_at = now()
  WHERE id = v_prop.id;

  -- Create HITL notice so Enterprise Admin sees digital signature immediately
  INSERT INTO public.enterprise_escalations (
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
    v_signer,
    v_prop.client_org,
    coalesce(nullif(v_prop.client_email, ''), v_prop.client_phone),
    'payment_terms',
    'Proposal ' || v_prop.proposal_no || ' DISETUJUI ONLINE oleh ' || v_signer || ' (' || v_role || '). Invoice ' || coalesce(v_invoice_no, '-') || ' menunggu verifikasi pembayaran.',
    'Notifikasi Persetujuan Proposal Digital dari tautan publik /proposal/' || v_prop.public_token,
    'Yth. ' || v_signer || ' (' || v_prop.client_org || '), terima kasih telah menyetujui Proposal ' || v_prop.proposal_no || '. Invoice ' || coalesce(v_invoice_no, '') || ' telah terbit dan lisensi akan aktif setelah pembayaran diverifikasi.',
    'high',
    'pending_human',
    'Finance & Enterprise Admin'
  );

  RETURN jsonb_build_object(
    'ok', true,
    'proposal_no', v_prop.proposal_no,
    'invoice_no', coalesce(v_invoice_no, ''),
    'order_id', v_order_id,
    'status', 'Approved',
    'signed_by', v_signer,
    'signed_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.approve_public_proposal(text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_public_proposal(text, text, text, text, text) TO anon, authenticated;

-- 5. Enterprise Admin Manual Conversion RPC (Proposal -> Billing Order)
CREATE OR REPLACE FUNCTION public.convert_proposal_to_billing_order(
  p_proposal_id uuid,
  p_channel_code text DEFAULT 'BCA_TRANSFER'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prop public.enterprise_proposals%ROWTYPE;
  v_order_id uuid;
  v_invoice_no text;
  v_cycle text;
  v_paid_now bigint;
  v_due bigint;
  v_seats int;
BEGIN
  IF NOT public.is_enterprise_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Enterprise Admin only.';
  END IF;

  SELECT * INTO v_prop FROM public.enterprise_proposals WHERE id = p_proposal_id LIMIT 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Proposal tidak ditemukan.';
  END IF;

  IF v_prop.converted_order_id IS NOT NULL THEN
    SELECT invoice_no INTO v_invoice_no FROM public.billing_orders WHERE id = v_prop.converted_order_id;
    RETURN jsonb_build_object('ok', true, 'order_id', v_prop.converted_order_id, 'invoice_no', coalesce(v_invoice_no, ''), 'already_converted', true);
  END IF;

  v_seats := greatest(1, coalesce(v_prop.student_seats, 0) + coalesce(v_prop.teacher_seats, 0));
  v_cycle := CASE
    WHEN v_prop.account_type = 'personal' THEN 'annual'
    WHEN v_prop.payment_scheme IN ('school_dp50', 'bos_2_termin') THEN 'school_dp50'
    ELSE 'school_full'
  END;

  IF v_cycle = 'school_dp50' THEN
    v_paid_now := round(v_prop.total_idr * 0.5);
    v_due := greatest(0, v_prop.total_idr - v_paid_now);
  ELSE
    v_paid_now := v_prop.total_idr;
    v_due := 0;
  END IF;

  v_invoice_no := 'INV-PROP-' || upper(substr(md5(v_prop.id::text || clock_timestamp()::text), 1, 6));

  INSERT INTO public.billing_orders (
    invoice_no, user_id, buyer_name, buyer_email, organization, account_type,
    education_level, selected_levels, plan_code, billing_cycle, seats,
    dpp_idr, ppn_11_idr, total_billed_idr, paid_now_idr, receivable_due_idr,
    gateway_fee_idr, cogs_ai_reserve_idr, sales_commission_idr, net_margin_idr,
    channel_code, payment_ref, status
  )
  VALUES (
    v_invoice_no, NULL, v_prop.client_name,
    coalesce(nullif(v_prop.client_email, ''), 'pengadaan@jarimatika3d.id'),
    v_prop.client_org, v_prop.account_type,
    coalesce(v_prop.selected_levels[1], 'sd'), v_prop.selected_levels, v_prop.plan_code,
    v_cycle, v_seats, v_prop.dpp_idr, v_prop.ppn_11_idr, v_prop.total_idr,
    v_paid_now, v_due, 0,
    greatest(0, round(v_prop.estimated_cost_idr * 0.7)),
    greatest(0, round(v_prop.dpp_idr * 0.05)),
    v_prop.net_margin_idr,
    coalesce(nullif(p_channel_code, ''), 'BCA_TRANSFER'),
    'Konversi Proposal ' || v_prop.proposal_no,
    'Waiting Verification'
  )
  RETURNING id INTO v_order_id;

  UPDATE public.enterprise_proposals
  SET
    converted_order_id = v_order_id,
    status = 'Converted',
    updated_at = now()
  WHERE id = v_prop.id;

  RETURN jsonb_build_object('ok', true, 'order_id', v_order_id, 'invoice_no', v_invoice_no, 'already_converted', false);
END;
$$;

REVOKE ALL ON FUNCTION public.convert_proposal_to_billing_order(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.convert_proposal_to_billing_order(uuid, text) TO authenticated;
