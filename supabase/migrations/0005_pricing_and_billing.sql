-- ============================================================================
-- 0005_pricing_and_billing.sql
-- Tiered Pricing by Education Level & Account Type, Payment Channels,
-- Billing Orders (Full / School DP 50%), Financing/COGS, & Auto Accounting
-- ============================================================================

-- 1. Pricing Plans Catalog (publicly readable)
CREATE TABLE IF NOT EXISTS public.pricing_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  name text NOT NULL,
  account_type text NOT NULL CHECK (account_type IN ('personal', 'school')),
  education_level text NOT NULL CHECK (education_level IN ('paud', 'sd', 'smp', 'sma', 'umum', 'all')),
  monthly_idr bigint NOT NULL DEFAULT 0,
  annual_idr bigint NOT NULL DEFAULT 0,
  per_seat_annual_idr bigint NOT NULL DEFAULT 0,
  min_seats int NOT NULL DEFAULT 1,
  max_seats int NOT NULL DEFAULT 1,
  cogs_ai_monthly_idr bigint NOT NULL DEFAULT 0,
  ppn_included boolean NOT NULL DEFAULT true,
  features text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Payment Settlement Channels (readable by authenticated APK users; editable only by enterprise_admin)
CREATE TABLE IF NOT EXISTS public.payment_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_code text UNIQUE NOT NULL,
  channel_name text NOT NULL,
  provider_type text NOT NULL CHECK (provider_type IN ('bank_transfer', 'ewallet', 'qris', 'gateway')),
  account_number text NOT NULL DEFAULT '',
  account_holder text NOT NULL DEFAULT '',
  contact_hint text NOT NULL DEFAULT '',
  mdr_percent numeric(5,2) NOT NULL DEFAULT 0,
  fixed_fee_idr bigint NOT NULL DEFAULT 0,
  settlement_account text NOT NULL DEFAULT 'Operasional Utama',
  instructions text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  sort_order int NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Billing Orders & Invoices (links APK checkout -> Licenses -> Accounting)
CREATE TABLE IF NOT EXISTS public.billing_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no text UNIQUE NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  buyer_name text NOT NULL,
  buyer_email text NOT NULL,
  organization text,
  account_type text NOT NULL CHECK (account_type IN ('personal', 'school')),
  education_level text NOT NULL DEFAULT 'sd',
  plan_code text NOT NULL REFERENCES public.pricing_plans(code),
  billing_cycle text NOT NULL CHECK (billing_cycle IN ('monthly', 'annual', 'school_full', 'school_dp50')),
  seats int NOT NULL DEFAULT 1,
  dpp_idr bigint NOT NULL DEFAULT 0,
  ppn_11_idr bigint NOT NULL DEFAULT 0,
  total_billed_idr bigint NOT NULL DEFAULT 0,
  paid_now_idr bigint NOT NULL DEFAULT 0,
  receivable_due_idr bigint NOT NULL DEFAULT 0,
  gateway_fee_idr bigint NOT NULL DEFAULT 0,
  cogs_ai_reserve_idr bigint NOT NULL DEFAULT 0,
  sales_commission_idr bigint NOT NULL DEFAULT 0,
  net_margin_idr bigint NOT NULL DEFAULT 0,
  channel_code text NOT NULL,
  payment_ref text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Waiting Verification', 'DP Paid', 'Paid', 'Rejected')),
  issued_license_key text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.pricing_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_channels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_orders ENABLE ROW LEVEL SECURITY;

-- Policies for pricing_plans
DROP POLICY IF EXISTS "Public read pricing plans" ON public.pricing_plans;
CREATE POLICY "Public read pricing plans" ON public.pricing_plans
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Enterprise admin manage pricing plans" ON public.pricing_plans;
CREATE POLICY "Enterprise admin manage pricing plans" ON public.pricing_plans
  FOR ALL USING (public.is_enterprise_admin()) WITH CHECK (public.is_enterprise_admin());

-- Policies for payment_channels (only signed-in users see bank/ewallet checkout info)
DROP POLICY IF EXISTS "Authenticated users read active payment channels" ON public.payment_channels;
CREATE POLICY "Authenticated users read active payment channels" ON public.payment_channels
  FOR SELECT USING (auth.role() = 'authenticated' OR public.is_enterprise_admin());

DROP POLICY IF EXISTS "Enterprise admin manage payment channels" ON public.payment_channels;
CREATE POLICY "Enterprise admin manage payment channels" ON public.payment_channels
  FOR ALL USING (public.is_enterprise_admin()) WITH CHECK (public.is_enterprise_admin());

-- Policies for billing_orders
DROP POLICY IF EXISTS "Users read own billing orders" ON public.billing_orders;
CREATE POLICY "Users read own billing orders" ON public.billing_orders
  FOR SELECT USING (auth.uid() = user_id OR public.is_enterprise_admin());

DROP POLICY IF EXISTS "Users insert own pending billing orders" ON public.billing_orders;
CREATE POLICY "Users insert own pending billing orders" ON public.billing_orders
  FOR INSERT WITH CHECK (
    auth.uid() = user_id
    AND status IN ('Pending', 'Waiting Verification')
  );

DROP POLICY IF EXISTS "Enterprise admin manage all billing orders" ON public.billing_orders;
CREATE POLICY "Enterprise admin manage all billing orders" ON public.billing_orders
  FOR ALL USING (public.is_enterprise_admin()) WITH CHECK (public.is_enterprise_admin());

-- 4. Seed Official Tiered Pricing Catalog
INSERT INTO public.pricing_plans
  (code, name, account_type, education_level, monthly_idr, annual_idr, per_seat_annual_idr, min_seats, max_seats, cogs_ai_monthly_idr, ppn_included, features, sort_order)
VALUES
  ('personal_free', 'Gratis (Uji Coba)', 'personal', 'all', 0, 0, 0, 1, 1, 0, true, ARRAY['Tangan 3D interaktif', 'Berhitung 1–10 & 1 operasi dasar', 'Audio Studio Kak Nara & Raka'], 1),
  ('personal_paud', 'Personal PAUD / TK', 'personal', 'paud', 19000, 190000, 190000, 1, 1, 1000, true, ARRAY['Fase Fondasi lengkap', 'Mode suara sangat lembut & lambat', 'Kontrol pendampingan Orang Tua'], 2),
  ('personal_sd', 'Personal SD (Fase A–C)', 'personal', 'sd', 29000, 290000, 290000, 1, 1, 1500, true, ARRAY['Perkalian 6–10, Bagi, KPK/FPB, Pecahan, Sudut', 'Pelacakan akurasi & kecepatan', 'Audio Studio + bimbingan step-by-step'], 3),
  ('personal_smp', 'Personal SMP (Fase D)', 'personal', 'smp', 39000, 390000, 390000, 1, 1, 2500, true, ARRAY['Perkalian 11–15, Bilangan Bulat, Aljabar Linear', 'AI Companion tanya-jawab konsep', 'Diagnostik kelemahan materi'], 4),
  ('personal_sma', 'Personal SMA & Umum', 'personal', 'sma', 49000, 490000, 490000, 1, 1, 4000, true, ARRAY['Perkalian 16–20, Trigonometri 5 Jari, Logaritma & Kalkulus', 'Persiapan SNBT/UTBK', 'Cloud Neural AI Companion'], 5),
  ('personal_family', 'Keluarga Pro (4 Anak)', 'personal', 'all', 69000, 690000, 172500, 4, 4, 6000, true, ARRAY['Hingga 4 akun anak lintas jenjang PAUD–SMA', 'Dasbor laporan Orang Tua', 'Akses penuh AI Companion & materi'], 6),
  ('school_paud', 'Sekolah PAUD / TK Mitra', 'school', 'paud', 10000, 100000, 100000, 50, 500, 800, false, ARRAY['Min. 50 kursi siswa + akun guru', 'Kode Lisensi Sekolah otomatis', 'Faktur & laporan kelas'], 7),
  ('school_sd', 'Sekolah SD (Fase A–C)', 'school', 'sd', 12500, 125000, 125000, 100, 1000, 1000, false, ARRAY['Min. 100 kursi siswa + guru SD', 'Dasbor kelas & ekspor progres', 'Dukungan Kurikulum AI'], 8),
  ('school_smp', 'Sekolah SMP (Fase D)', 'school', 'smp', 14000, 140000, 140000, 150, 1500, 1500, false, ARRAY['Min. 150 kursi siswa + guru Matematika', 'Aljabar, Sudut & Akar Pangkat 3D', 'Agen Kurikulum AI untuk Guru'], 9),
  ('school_sma', 'Sekolah SMA / SMK (Fase E–F)', 'school', 'sma', 15000, 150000, 150000, 200, 2000, 2200, false, ARRAY['Min. 200 kursi siswa + guru', 'Trigonometri 5 Jari, Kalkulus & SNBT', 'Cloud AI kuota institusi'], 10),
  ('school_enterprise', 'Yayasan / Dinas Enterprise', 'school', 'all', 9500, 95000, 95000, 500, 10000, 1200, false, ARRAY['Min. 500 kursi lintas PAUD–SMA', 'Termin pembayaran DP 50% / NET-30', 'Pelatihan guru & SLA prioritas'], 11)
ON CONFLICT (code) DO NOTHING;

-- 5. Server-Calculated Billing Submission RPC (prevents client price tampering)
CREATE OR REPLACE FUNCTION public.submit_billing_order(
  p_plan_code text,
  p_billing_cycle text,
  p_seats int,
  p_channel_code text,
  p_buyer_name text,
  p_organization text DEFAULT NULL,
  p_payment_ref text DEFAULT ''
)
RETURNS public.billing_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
  v_plan public.pricing_plans%ROWTYPE;
  v_ch public.payment_channels%ROWTYPE;
  v_seats int;
  v_base bigint;
  v_dpp bigint;
  v_ppn bigint;
  v_total bigint;
  v_paid_now bigint;
  v_receivable bigint;
  v_gw_fee bigint;
  v_cogs bigint;
  v_comm bigint := 0;
  v_margin bigint;
  v_inv text;
  v_order public.billing_orders%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_uid;
  SELECT * INTO v_plan FROM public.pricing_plans WHERE code = p_plan_code AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pricing plan not found: %', p_plan_code;
  END IF;

  SELECT * INTO v_ch FROM public.payment_channels WHERE channel_code = p_channel_code AND is_active = true;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment channel not found: %', p_channel_code;
  END IF;

  v_seats := greatest(v_plan.min_seats, least(v_plan.max_seats, coalesce(p_seats, v_plan.min_seats)));

  IF v_plan.account_type = 'school' THEN
    v_base := v_plan.per_seat_annual_idr * v_seats;
    v_dpp := v_base;
    v_ppn := round(v_dpp * 0.11);
    v_total := v_dpp + v_ppn;
    IF p_billing_cycle = 'school_dp50' THEN
      v_paid_now := round(v_total * 0.50);
      v_receivable := v_total - v_paid_now;
    ELSE
      v_paid_now := v_total;
      v_receivable := 0;
    END IF;
    v_cogs := v_plan.cogs_ai_monthly_idr * v_seats * 12;
  ELSE
    IF p_billing_cycle = 'monthly' THEN
      v_total := v_plan.monthly_idr;
      v_cogs := v_plan.cogs_ai_monthly_idr;
    ELSE
      v_total := v_plan.annual_idr;
      v_cogs := v_plan.cogs_ai_monthly_idr * 12;
    END IF;
    -- Personal prices are PPN-inclusive
    v_dpp := round(v_total / 1.11);
    v_ppn := v_total - v_dpp;
    v_paid_now := v_total;
    v_receivable := 0;
  END IF;

  v_gw_fee := round(v_paid_now * (v_ch.mdr_percent / 100.0)) + v_ch.fixed_fee_idr;
  v_margin := v_dpp - v_gw_fee - v_cogs - v_comm;
  v_inv := 'INV-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(random()::text), 1, 5));

  INSERT INTO public.billing_orders (
    invoice_no, user_id, buyer_name, buyer_email, organization,
    account_type, education_level, plan_code, billing_cycle, seats,
    dpp_idr, ppn_11_idr, total_billed_idr, paid_now_idr, receivable_due_idr,
    gateway_fee_idr, cogs_ai_reserve_idr, sales_commission_idr, net_margin_idr,
    channel_code, payment_ref, status
  )
  VALUES (
    v_inv, v_uid, coalesce(nullif(trim(p_buyer_name), ''), split_part(v_email, '@', 1)),
    coalesce(v_email, 'user@jarimatika3d.id'), nullif(trim(coalesce(p_organization, '')), ''),
    v_plan.account_type, v_plan.education_level, v_plan.code, p_billing_cycle, v_seats,
    v_dpp, v_ppn, v_total, v_paid_now, v_receivable,
    v_gw_fee, v_cogs, v_comm, v_margin,
    v_ch.channel_code, coalesce(trim(p_payment_ref), ''),
    CASE WHEN length(trim(coalesce(p_payment_ref, ''))) > 0 THEN 'Waiting Verification' ELSE 'Pending' END
  )
  RETURNING * INTO v_order;

  RETURN v_order;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_billing_order(text, text, int, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_billing_order(text, text, int, text, text, text, text) TO authenticated;

-- 6. Atomic Approval RPC: Billing -> License Key -> User Profile -> Accounting Ledger
CREATE OR REPLACE FUNCTION public.approve_billing_order(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.billing_orders%ROWTYPE;
  v_ch public.payment_channels%ROWTYPE;
  v_plan public.pricing_plans%ROWTYPE;
  v_lic_key text;
  v_new_status text;
  v_plan_label text;
  v_tier text;
  v_levels text[];
  v_expires date;
BEGIN
  IF NOT public.is_enterprise_admin() THEN
    RAISE EXCEPTION 'Only enterprise_admin can approve billing orders';
  END IF;

  SELECT * INTO v_order FROM public.billing_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_order.status IN ('Paid', 'DP Paid') AND v_order.issued_license_key IS NOT NULL THEN
    RETURN jsonb_build_object('already_approved', true, 'license_key', v_order.issued_license_key);
  END IF;

  SELECT * INTO v_plan FROM public.pricing_plans WHERE code = v_order.plan_code;
  SELECT * INTO v_ch FROM public.payment_channels WHERE channel_code = v_order.channel_code;

  v_new_status := CASE WHEN v_order.receivable_due_idr > 0 THEN 'DP Paid' ELSE 'Paid' END;
  v_plan_label := CASE
    WHEN v_plan.code = 'school_enterprise' THEN 'Enterprise'
    WHEN v_plan.account_type = 'school' THEN 'Sekolah'
    ELSE 'Siswa Pro'
  END;
  v_tier := CASE
    WHEN v_plan.code = 'school_enterprise' THEN 'enterprise'
    WHEN v_plan.account_type = 'school' THEN 'school'
    ELSE 'pro'
  END;
  v_levels := CASE
    WHEN v_plan.education_level = 'all' THEN ARRAY['paud', 'sd', 'smp', 'sma', 'umum']
    ELSE ARRAY[v_plan.education_level]
  END;
  v_expires := CASE
    WHEN v_order.billing_cycle = 'monthly' THEN (current_date + interval '30 days')::date
    ELSE (current_date + interval '1 year')::date
  END;
  v_lic_key := (CASE
    WHEN v_tier = 'enterprise' THEN 'JRM-ENT-'
    WHEN v_tier = 'school' THEN 'JRM-SCH-'
    ELSE 'JRM-PRO-'
  END) || to_char(now(), 'YYYY') || '-' || upper(substr(md5(v_order.id::text || now()::text), 1, 6));

  INSERT INTO public.licenses (
    license_key, holder_name, holder_email, plan, education_levels,
    max_seats, used_seats, status, expires_at, entitlements
  )
  VALUES (
    v_lic_key,
    coalesce(v_order.organization, v_order.buyer_name),
    v_order.buyer_email,
    v_plan_label,
    v_levels,
    v_order.seats,
    1,
    'Active',
    v_expires,
    v_plan.features
  );

  IF v_order.user_id IS NOT NULL THEN
    UPDATE public.profiles
    SET
      license_tier = v_tier,
      school_license_code = CASE WHEN v_order.account_type = 'school' THEN v_lic_key ELSE school_license_code END
    WHERE id = v_order.user_id;
  END IF;

  INSERT INTO public.accounting_transactions (
    tx_date, ref_no, tx_type, category, description,
    amount_idr, tax_ppn_idr, invoice_status, account_name
  )
  VALUES (
    current_date,
    v_order.invoice_no,
    'Revenue',
    CASE WHEN v_order.account_type = 'school' THEN 'Lisensi B2B Sekolah' ELSE 'Langganan B2C Pro' END,
    v_plan.name || ' (' || v_order.seats || ' kursi) via ' || coalesce(v_ch.channel_name, v_order.channel_code),
    v_order.dpp_idr,
    v_order.ppn_11_idr,
    'Paid',
    coalesce(v_ch.settlement_account, 'Rekening Utama')
  );

  IF (v_order.gateway_fee_idr + v_order.cogs_ai_reserve_idr) > 0 THEN
    INSERT INTO public.accounting_transactions (
      tx_date, ref_no, tx_type, category, description,
      amount_idr, tax_ppn_idr, invoice_status, account_name
    )
    VALUES (
      current_date,
      'COST-' || v_order.invoice_no,
      'Expense',
      'Pembiayaan Transaksi & Cadangan Cloud AI',
      'Fee MDR (' || v_order.gateway_fee_idr || ') + Cadangan Cloud AI (' || v_order.cogs_ai_reserve_idr || ') untuk ' || v_order.invoice_no,
      v_order.gateway_fee_idr + v_order.cogs_ai_reserve_idr,
      0,
      'Paid',
      coalesce(v_ch.settlement_account, 'Rekening Utama')
    );
  END IF;

  UPDATE public.billing_orders
  SET status = v_new_status, issued_license_key = v_lic_key
  WHERE id = p_order_id;

  INSERT INTO public.admin_audit_logs (actor_id, actor_email, module, action, target)
  VALUES (
    auth.uid(),
    coalesce((SELECT email FROM auth.users WHERE id = auth.uid()), 'enterprise-admin'),
    'Billing & Accounting',
    'APPROVE_ORDER',
    v_order.invoice_no || ' -> ' || v_lic_key
  );

  RETURN jsonb_build_object(
    'approved', true,
    'status', v_new_status,
    'license_key', v_lic_key,
    'invoice_no', v_order.invoice_no
  );
END;
$$;

REVOKE ALL ON FUNCTION public.approve_billing_order(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.approve_billing_order(uuid) TO authenticated;
