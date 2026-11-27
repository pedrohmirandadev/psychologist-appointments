create table public.clients (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles(id) on delete set null,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 160),
  email text,
  phone text,
  cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  birth_date date,
  address text,
  emergency_contact_name text,
  emergency_contact_phone text,
  notes text,
  default_remote_price numeric(12,2) check (default_remote_price >= 0),
  default_onsite_price numeric(12,2) check (default_onsite_price >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index clients_cpf_unique on public.clients(cpf) where cpf is not null;
create index clients_name_idx on public.clients(lower(regexp_replace(btrim(full_name), '\s+', ' ', 'g')));
create index if not exists idx_payments_client_id on public.payments(client_id);

create trigger trg_clients_updated_at before update on public.clients
for each row execute function public.set_updated_at();

-- Keep existing IDs so every appointment, request and payment keeps its owner.
insert into public.clients (id, profile_id, full_name, email, phone, created_at)
select p.id, p.id,
  coalesce(nullif(btrim(p.full_name), ''), u.email, 'Cliente'), u.email, p.phone, p.created_at
from public.profiles p
left join auth.users u on u.id = p.id
where p.role = 'client'
  or exists (select 1 from public.appointments a where a.client_id = p.id)
  or exists (select 1 from public.appointment_requests r where r.client_id = p.id)
  or exists (select 1 from public.payments pay where pay.client_id = p.id);

alter table public.appointments drop constraint appointments_client_id_fkey;
alter table public.appointments add constraint appointments_client_id_fkey
  foreign key (client_id) references public.clients(id) on delete restrict;
alter table public.appointment_requests drop constraint appointment_requests_client_id_fkey;
alter table public.appointment_requests add constraint appointment_requests_client_id_fkey
  foreign key (client_id) references public.clients(id) on delete restrict;
alter table public.payments drop constraint payments_client_id_fkey;
alter table public.payments add constraint payments_client_id_fkey
  foreign key (client_id) references public.clients(id) on delete restrict;

alter table public.clients enable row level security;
grant select, insert, update on public.clients to authenticated;
grant all on public.clients to service_role;

create policy clients_select_self_or_admin on public.clients for select to authenticated
using ((select public.is_admin()) or profile_id = (select auth.uid()));
create policy clients_insert_admin_or_self on public.clients for insert to authenticated
with check ((select public.is_admin()) or (profile_id = (select auth.uid()) and (select public.current_app_role()) = 'client'));
create policy clients_update_admin on public.clients for update to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy appointments_select_self_or_admin on public.appointments;
create policy appointments_select_self_or_admin on public.appointments for select to authenticated
using ((select public.is_admin()) or client_id in (select id from public.clients where profile_id = (select auth.uid())));

drop policy requests_select_self_or_admin on public.appointment_requests;
create policy requests_select_self_or_admin on public.appointment_requests for select to authenticated
using ((select public.is_admin()) or proposed_by = (select auth.uid())
  or client_id in (select id from public.clients where profile_id = (select auth.uid())));
drop policy requests_insert_self on public.appointment_requests;
create policy requests_insert_self on public.appointment_requests for insert to authenticated
with check (proposed_by = (select auth.uid()) and status = 'pending'
  and client_id in (select id from public.clients where profile_id = (select auth.uid())));

drop policy payments_select_self_or_admin on public.payments;
create policy payments_select_self_or_admin on public.payments for select to authenticated
using ((select public.is_admin()) or client_id in (select id from public.clients where profile_id = (select auth.uid())));

-- Client creation and appointment creation succeed or roll back together.
create function public.create_appointment_with_client(appointment_data jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  client_uuid uuid;
  matched_clients uuid[];
  client_name text;
  normalized_name text;
  appointment_uuid uuid;
  starts_at timestamptz;
  ends_at timestamptz;
  minutes integer;
  amount numeric;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;

  starts_at := (appointment_data->>'start_date_time')::timestamptz;
  ends_at := (appointment_data->>'end_date_time')::timestamptz;
  minutes := coalesce((appointment_data->>'duration')::integer, 60);
  amount := coalesce((appointment_data->>'price')::numeric, 0);
  if starts_at is null or ends_at is null or ends_at <= starts_at
    or minutes < 15 or minutes > 480 or ends_at <> starts_at + make_interval(mins => minutes)
    or amount < 0 or char_length(btrim(coalesce(appointment_data->>'title', ''))) not between 2 and 160 then
    raise exception 'Invalid appointment details.' using errcode = '23514';
  end if;

  client_uuid := nullif(appointment_data->>'client_id', '')::uuid;
  if client_uuid is not null then
    if not exists (select 1 from public.clients where id = client_uuid) then
      raise exception 'CLIENT_NOT_FOUND' using errcode = 'P0002';
    end if;
  else
    client_name := regexp_replace(btrim(coalesce(appointment_data->>'client_name', '')), '\s+', ' ', 'g');
    if char_length(client_name) not between 2 and 160 then
      raise exception 'CLIENT_NAME_REQUIRED' using errcode = '23514';
    end if;
    normalized_name := lower(client_name);
    perform pg_advisory_xact_lock(hashtextextended('client-name:' || normalized_name, 0));
    select array_agg(id) into matched_clients from public.clients
      where lower(regexp_replace(btrim(full_name), '\s+', ' ', 'g')) = normalized_name;
    if cardinality(matched_clients) > 1 then
      raise exception 'CLIENT_NAME_AMBIGUOUS' using errcode = '23514';
    elsif cardinality(matched_clients) = 1 then
      client_uuid := matched_clients[1];
    else
      insert into public.clients(full_name) values (client_name) returning id into client_uuid;
    end if;
  end if;

  insert into public.appointments (
    title, description, price, location, is_remote, meeting_url, start_date_time,
    end_date_time, duration, status, appointment_type_id, client_id, notes
  ) values (
    appointment_data->>'title', appointment_data->>'description', amount,
    appointment_data->>'location', coalesce((appointment_data->>'is_remote')::boolean, true),
    nullif(appointment_data->>'meeting_url', ''), starts_at, ends_at, minutes,
    coalesce((appointment_data->>'status')::public.appointment_status, 'approved'),
    nullif(appointment_data->>'appointment_type_id', '')::uuid, client_uuid, appointment_data->>'notes'
  ) returning id into appointment_uuid;
  return appointment_uuid;
end;
$$;

revoke all on function public.create_appointment_with_client(jsonb) from public, anon;
grant execute on function public.create_appointment_with_client(jsonb) to authenticated;
