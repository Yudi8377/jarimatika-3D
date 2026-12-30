-- Enterprise Management System, Role-Based Access & CMS schema for Jarimatika 3D

-- 1. Extend profiles with education role, tier & organization (prevent self-elevation to admin)
alter table public.profiles
  add column if not exists role text not null default 'student',
  add column if not exists education_level text not null default 'sd',
  add column if not exists organization text,
  add column if not exists license_tier text not null default 'free';

alter table public.curriculum_modules
  add column if not exists is_active boolean not null default true;

create or replace function public.is_enterprise_admin()
returns boolean
language sql
stable
security definer
set search_path = 'public'
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('admin', 'enterprise_admin')
  );
$$;

-- Prevent non-admin users from self-promoting to admin/enterprise_admin or altering license_tier directly
create or replace function public.guard_profile_role_update()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  if not public.is_enterprise_admin() then
    if new.role is distinct from old.role then
      if new.role not in ('student', 'parent', 'teacher', 'school_admin') then
        new.role := old.role;
      end if;
    end if;
    new.license_tier := old.license_tier;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role_update on public.profiles;
create trigger trg_guard_profile_role_update
  before update on public.profiles
  for each row execute function public.guard_profile_role_update();

-- Update handle_new_user to capture safe role & education_level metadata
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  requested_role text := coalesce(new.raw_user_meta_data ->> 'role', 'student');
  requested_level text := coalesce(new.raw_user_meta_data ->> 'education_level', 'sd');
  safe_role text;
  safe_level text;
begin
  safe_role := case
    when requested_role in ('student', 'parent', 'teacher', 'school_admin') then requested_role
    else 'student'
  end;
  safe_level := case
    when requested_level in ('paud', 'sd', 'smp', 'sma', 'umum') then requested_level
    else 'sd'
  end;

  insert into public.profiles (id, display_name, role, education_level, organization)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    safe_role,
    safe_level,
    new.raw_user_meta_data ->> 'organization'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Allow admins to inspect all profiles for CRM/License management
drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles for select
  using (public.is_enterprise_admin());

drop policy if exists "Admins can update any profile" on public.profiles;
create policy "Admins can update any profile"
  on public.profiles for update
  using (public.is_enterprise_admin());

drop policy if exists "Admins and owners can update curriculum modules" on public.curriculum_modules;
create policy "Admins and owners can update curriculum modules"
  on public.curriculum_modules for update
  using (public.is_enterprise_admin() or auth.uid() = created_by);

drop policy if exists "Admins and owners can delete curriculum modules" on public.curriculum_modules;
create policy "Admins and owners can delete curriculum modules"
  on public.curriculum_modules for delete
  using (public.is_enterprise_admin() or auth.uid() = created_by);

-- 2. CRM Accounts & Pipeline
create table if not exists public.crm_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  account_type text not null default 'B2B_School',
  education_level text not null default 'sd',
  contact_name text not null,
  contact_email text not null,
  phone text default '',
  stage text not null default 'Prospek',
  seats integer not null default 1,
  arr_idr bigint not null default 0,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.crm_accounts enable row level security;
create policy "Enterprise admins manage crm_accounts"
  on public.crm_accounts for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

-- 3. ERP Operations, Assets, Procurement & SLA Tickets
create table if not exists public.erp_operations (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  title text not null,
  department text not null default 'Operasional',
  category text not null default 'Project',
  status text not null default 'Planned',
  owner_name text not null default '',
  budget_idr bigint not null default 0,
  due_date date,
  notes text default '',
  created_at timestamptz not null default now()
);

alter table public.erp_operations enable row level security;
create policy "Enterprise admins manage erp_operations"
  on public.erp_operations for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

-- 4. Accounting Ledger & Invoicing
create table if not exists public.accounting_transactions (
  id uuid primary key default gen_random_uuid(),
  tx_date date not null default current_date,
  ref_no text not null,
  tx_type text not null default 'Revenue',
  category text not null,
  description text not null,
  amount_idr bigint not null default 0,
  tax_ppn_idr bigint not null default 0,
  invoice_status text not null default 'Paid',
  account_name text not null default 'Kas & Bank Utama',
  created_at timestamptz not null default now()
);

alter table public.accounting_transactions enable row level security;
create policy "Enterprise admins manage accounting_transactions"
  on public.accounting_transactions for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

-- 5. License Management & Entitlements
create table if not exists public.licenses (
  id uuid primary key default gen_random_uuid(),
  license_key text unique not null,
  holder_name text not null,
  holder_email text not null,
  plan text not null default 'Sekolah',
  education_levels text[] not null default array['paud','sd','smp','sma','umum'],
  max_seats integer not null default 50,
  used_seats integer not null default 0,
  status text not null default 'Active',
  expires_at date,
  entitlements text[] not null default array['3d_hands','ai_companion','curriculum_pro'],
  created_at timestamptz not null default now()
);

alter table public.licenses enable row level security;
create policy "Enterprise admins manage licenses"
  on public.licenses for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

-- 6. HRD Employees & Payroll Runs
create table if not exists public.hr_employees (
  id uuid primary key default gen_random_uuid(),
  emp_code text unique not null,
  full_name text not null,
  job_title text not null,
  department text not null,
  employment_type text not null default 'Full-Time',
  status text not null default 'Active',
  base_salary_idr bigint not null default 0,
  allowance_idr bigint not null default 0,
  bpjs_pph_idr bigint not null default 0,
  join_date date not null default current_date,
  created_at timestamptz not null default now()
);

alter table public.hr_employees enable row level security;
create policy "Enterprise admins manage hr_employees"
  on public.hr_employees for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

create table if not exists public.hr_payroll_runs (
  id uuid primary key default gen_random_uuid(),
  period_label text not null,
  total_employees integer not null default 0,
  gross_total_idr bigint not null default 0,
  deduction_total_idr bigint not null default 0,
  net_total_idr bigint not null default 0,
  status text not null default 'Disbursed',
  processed_by text not null default 'HRD System',
  created_at timestamptz not null default now()
);

alter table public.hr_payroll_runs enable row level security;
create policy "Enterprise admins manage hr_payroll_runs"
  on public.hr_payroll_runs for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

-- 7. CMS Menus, Feature Flags & Software Releases (Public Read, Admin Write)
create table if not exists public.cms_menus (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  label text not null,
  path text not null,
  icon text not null default '📌',
  allowed_roles text[] not null default array['guest','student','parent','teacher','school_admin','admin','enterprise_admin'],
  allowed_levels text[] not null default array['paud','sd','smp','sma','umum'],
  sort_order integer not null default 10,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.cms_menus enable row level security;
create policy "Anyone can read active cms_menus"
  on public.cms_menus for select
  using (true);
create policy "Enterprise admins manage cms_menus"
  on public.cms_menus for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

create table if not exists public.cms_features (
  id uuid primary key default gen_random_uuid(),
  feature_key text unique not null,
  name text not null,
  description text not null default '',
  category text not null default 'Core',
  enabled boolean not null default true,
  allowed_roles text[] not null default array['guest','student','parent','teacher','school_admin','admin','enterprise_admin'],
  allowed_levels text[] not null default array['paud','sd','smp','sma','umum'],
  updated_at timestamptz not null default now()
);

alter table public.cms_features enable row level security;
create policy "Anyone can read cms_features"
  on public.cms_features for select
  using (true);
create policy "Enterprise admins manage cms_features"
  on public.cms_features for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

create table if not exists public.software_releases (
  id uuid primary key default gen_random_uuid(),
  version text unique not null,
  channel text not null default 'stable',
  title text not null,
  changelog text[] not null default '{}',
  rollout_percent integer not null default 100,
  is_mandatory boolean not null default false,
  status text not null default 'Published',
  released_at timestamptz not null default now()
);

alter table public.software_releases enable row level security;
create policy "Anyone can read software_releases"
  on public.software_releases for select
  using (true);
create policy "Enterprise admins manage software_releases"
  on public.software_releases for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text not null default 'system',
  module text not null,
  action text not null,
  target text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.admin_audit_logs enable row level security;
create policy "Enterprise admins manage admin_audit_logs"
  on public.admin_audit_logs for all
  using (public.is_enterprise_admin())
  with check (public.is_enterprise_admin());

-- Seed default CMS menus, feature flags, and current release
insert into public.cms_menus (slug, label, path, icon, allowed_roles, allowed_levels, sort_order, is_active) values
  ('home', 'Beranda', '/', '🏠', array['guest','student','parent','teacher','school_admin','admin','enterprise_admin'], array['paud','sd','smp','sma','umum'], 1, true),
  ('learn', 'Belajar', '/learn', '🖐️', array['guest','student','parent','teacher','school_admin','admin','enterprise_admin'], array['paud','sd','smp','sma','umum'], 2, true),
  ('practice', 'Latihan', '/practice', '🎯', array['guest','student','parent','teacher','school_admin','admin','enterprise_admin'], array['paud','sd','smp','sma','umum'], 3, true),
  ('profile', 'Progres', '/profile', '📊', array['student','parent','teacher','school_admin','admin','enterprise_admin'], array['paud','sd','smp','sma','umum'], 4, true),
  ('admin', 'Enterprise Admin', '/admin', '🏢', array['school_admin','admin','enterprise_admin'], array['paud','sd','smp','sma','umum'], 5, true)
on conflict (slug) do nothing;

insert into public.cms_features (feature_key, name, description, category, enabled, allowed_roles, allowed_levels) values
  ('webgl_3d_hands', 'Tangan 3D Anatomis WebGL', 'Render tangan manusia 3D ber-rig skeletal dengan tekstur kulit & kuku realistis.', '3D Engine', true, array['guest','student','parent','teacher','school_admin','admin','enterprise_admin'], array['paud','sd','smp','sma','umum']),
  ('ai_companion_studio', 'Kak Nara & Kak Raka Audio Studio', 'Suara neural bahasa Indonesia alami dengan jeda napas tenang.', 'Multi-Agent AI', true, array['guest','student','parent','teacher','school_admin','admin','enterprise_admin'], array['paud','sd','smp','sma','umum']),
  ('ai_cloud_tts', 'Cloud LLM & Neural TTS Penuh', 'Penjelasan AI adaptif real-time melalui Supabase Edge Function.', 'Multi-Agent AI', true, array['teacher','school_admin','admin','enterprise_admin'], array['sd','smp','sma','umum']),
  ('curriculum_updater', 'Agen Pembaru Kurikulum AI', 'Menambah operasi bilangan baru sesuai Kurikulum Merdeka.', 'Kurikulum', true, array['teacher','school_admin','admin','enterprise_admin'], array['paud','sd','smp','sma','umum']),
  ('parent_analytics', 'Laporan Progres Orang Tua & Guru', 'Rekap akurasi, kecepatan respons, dan rekomendasi jenjang.', 'Analytics', true, array['parent','teacher','school_admin','admin','enterprise_admin'], array['paud','sd','smp','sma','umum'])
on conflict (feature_key) do nothing;

insert into public.software_releases (version, channel, title, changelog, rollout_percent, is_mandatory, status) values
  ('v2.4.0', 'enterprise', 'Anatomical 3D Hands + Enterprise Management Suite', array[
    'Upgrade model tangan 3D ke mesh ber-rig skeletal penuh + tekstur kulit & kuku UV-baked',
    'Penambahan matriks hak akses & peran per jenjang PAUD–SMA–Umum di halaman utama',
    'Peluncuran Enterprise Admin Dashboard (CRM, ERP, Accounting, License, HRD & Payroll, CMS)'
  ], 100, false, 'Published'),
  ('v2.3.0', 'stable', 'Kurikulum Merdeka Fase A–F & Agen Pembaru Kurikulum', array[
    'Ekspansi materi KPK/FPB, pecahan, sudut, aljabar linear, trigonometri 5 jari, turunan & integral',
    'Dukungan modul dinamis di tabel Supabase curriculum_modules'
  ], 100, false, 'Archived')
on conflict (version) do nothing;
