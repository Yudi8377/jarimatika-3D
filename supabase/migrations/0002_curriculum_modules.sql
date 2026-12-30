create table if not exists public.curriculum_modules (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  level_ids text[] not null,
  fase text not null,
  element text not null,
  label text not null,
  symbol text not null,
  hint text not null,
  template_kind text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.curriculum_modules enable row level security;

create policy "Curriculum modules are readable by everyone"
  on public.curriculum_modules for select
  using (true);

create policy "Authenticated users can insert curriculum modules"
  on public.curriculum_modules for insert
  with check (auth.uid() = created_by);
