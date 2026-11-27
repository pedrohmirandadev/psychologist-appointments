create extension if not exists "pgcrypto";

create type public.app_role as enum ('admin', 'client');
create type public.appointment_status as enum ('pending', 'approved', 'rejected', 'completed', 'cancelled');
create type public.blocked_slot_kind as enum ('specific', 'range', 'recurring', 'holiday', 'manual');

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  slug public.app_role unique not null,
  name text not null,
  created_at timestamptz not null default now()
);

insert into public.roles (slug, name)
values ('admin', 'Admin'), ('client', 'Client')
on conflict (slug) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  phone text,
  role public.app_role not null default 'client',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.appointment_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  default_duration integer not null default 60 check (default_duration > 0),
  default_price numeric(12,2) not null default 0,
  color text not null default '#7c3aed',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.appointment_requests (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  notes text,
  preferred_start timestamptz not null,
  duration integer,
  status public.appointment_status not null default 'pending',
  appointment_type_id uuid not null references public.appointment_types(id) on delete restrict,
  client_id uuid not null references public.profiles(id) on delete cascade,
  proposed_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  price numeric(12,2) not null default 0,
  location text,
  is_remote boolean not null default true,
  meeting_url text,
  start_date_time timestamptz not null,
  end_date_time timestamptz not null,
  duration integer not null default 60 check (duration > 0),
  status public.appointment_status not null default 'pending',
  appointment_type_id uuid references public.appointment_types(id) on delete set null,
  client_id uuid not null references public.profiles(id) on delete cascade,
  notes text,
  request_id uuid references public.appointment_requests(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.blocked_slots (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  reason text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  kind public.blocked_slot_kind not null default 'manual',
  recurrence_rule text,
  timezone text not null default 'America/Sao_Paulo',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references public.appointments(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  amount numeric(12,2) not null,
  currency text not null default 'BRL',
  status text not null default 'pending',
  due_date date,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_appointments_client_id on public.appointments (client_id);
create index if not exists idx_appointments_start_date_time on public.appointments (start_date_time);
create index if not exists idx_appointments_status on public.appointments (status);
create index if not exists idx_requests_client_id on public.appointment_requests (client_id);
create index if not exists idx_requests_status on public.appointment_requests (status);
create index if not exists idx_blocked_slots_time on public.blocked_slots (start_at, end_at);
create index if not exists idx_profiles_role on public.profiles (role);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger trg_appointment_types_updated_at before update on public.appointment_types
for each row execute function public.set_updated_at();
create trigger trg_appointment_requests_updated_at before update on public.appointment_requests
for each row execute function public.set_updated_at();
create trigger trg_appointments_updated_at before update on public.appointments
for each row execute function public.set_updated_at();
create trigger trg_blocked_slots_updated_at before update on public.blocked_slots
for each row execute function public.set_updated_at();
create trigger trg_payments_updated_at before update on public.payments
for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'),
    new.raw_user_meta_data->>'avatar_url',
    new.raw_user_meta_data->>'phone',
    coalesce((new.raw_user_meta_data->>'role')::public.app_role, 'client')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();
