create table if not exists public.availability_rules (
  id uuid primary key default gen_random_uuid(),
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  timezone text not null default 'America/Sao_Paulo',
  is_active boolean not null default true,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists idx_availability_rules_weekday on public.availability_rules (weekday, start_time);
alter table public.availability_rules enable row level security;

create policy "availability_rules_select_authenticated"
on public.availability_rules for select to authenticated using (true);

create policy "availability_rules_manage_admin"
on public.availability_rules for all to authenticated
using (public.is_admin()) with check (public.is_admin());

create trigger trg_availability_rules_updated_at before update on public.availability_rules
for each row execute function public.set_updated_at();
