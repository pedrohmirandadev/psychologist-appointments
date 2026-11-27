create extension if not exists btree_gist;

create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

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
    'client'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin"
on public.profiles for update to authenticated
using (id = auth.uid() or public.is_admin())
with check (
  public.is_admin()
  or (id = auth.uid() and role = public.current_app_role())
);

drop policy if exists "appointments_manage_admin" on public.appointments;
create policy "appointments_insert_admin"
on public.appointments for insert to authenticated
with check (public.is_admin());

drop policy if exists "appointments_update_self_or_admin" on public.appointments;
create policy "appointments_update_admin"
on public.appointments for update to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "requests_insert_self" on public.appointment_requests;
create policy "requests_insert_self"
on public.appointment_requests for insert to authenticated
with check (
  client_id = auth.uid()
  and proposed_by = auth.uid()
  and status = 'pending'
);

alter table public.appointments
  add constraint appointments_valid_time check (end_date_time > start_date_time);

alter table public.appointments
  add constraint appointments_no_overlap
  exclude using gist (
    tstzrange(start_date_time, end_date_time, '[)') with &&
  ) where (status in ('pending', 'approved'));

create or replace function public.guard_appointment_block_overlap()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.blocked_slots b
    where tstzrange(new.start_date_time, new.end_date_time, '[)')
      && tstzrange(b.start_at, b.end_at, '[)')
  ) then
    raise exception 'Appointment overlaps an unavailable period.' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_appointment_block_overlap on public.appointments;
create trigger trg_guard_appointment_block_overlap
before insert or update of start_date_time, end_date_time on public.appointments
for each row execute function public.guard_appointment_block_overlap();

create or replace function public.guard_appointment_request_availability()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  request_end timestamptz;
  clinic_local timestamp;
  weekday_number integer;
  local_start time;
  local_end time;
  clinic_timezone text;
begin
  select coalesce(new.duration, t.default_duration), coalesce(r.timezone, 'America/Sao_Paulo')
    into new.duration, clinic_timezone
  from public.appointment_types t
  left join lateral (
    select ar.timezone from public.availability_rules ar where ar.is_active limit 1
  ) r on true
  where t.id = new.appointment_type_id;

  request_end := new.preferred_start + make_interval(mins => new.duration);
  clinic_local := new.preferred_start at time zone clinic_timezone;
  weekday_number := extract(dow from clinic_local)::integer;
  local_start := clinic_local::time;
  local_end := request_end at time zone clinic_timezone;

  if not exists (
    select 1 from public.availability_rules ar
    where ar.is_active
      and ar.weekday = weekday_number
      and local_start >= ar.start_time
      and local_end::time <= ar.end_time
      and (request_end at time zone ar.timezone)::date = clinic_local::date
  ) then
    raise exception 'Requested time is outside clinic availability.' using errcode = '23514';
  end if;

  if exists (
    select 1 from public.blocked_slots b
    where tstzrange(new.preferred_start, request_end, '[)') && tstzrange(b.start_at, b.end_at, '[)')
  ) then
    raise exception 'Requested time overlaps an unavailable period.' using errcode = '23514';
  end if;

  if exists (
    select 1 from public.appointments a
    where a.status in ('pending', 'approved')
      and tstzrange(new.preferred_start, request_end, '[)') && tstzrange(a.start_date_time, a.end_date_time, '[)')
  ) then
    raise exception 'Requested time is already booked.' using errcode = '23P01';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_appointment_request_availability on public.appointment_requests;
create trigger trg_guard_appointment_request_availability
before insert or update of preferred_start, duration, appointment_type_id on public.appointment_requests
for each row when (new.status = 'pending')
execute function public.guard_appointment_request_availability();

alter table public.appointment_requests
  add column if not exists is_remote boolean not null default true,
  add column if not exists location text,
  add column if not exists meeting_url text,
  add column if not exists proposed_price numeric(12,2);

create or replace function public.approve_appointment_request(request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  request_row public.appointment_requests%rowtype;
  type_row public.appointment_types%rowtype;
  created_appointment_id uuid;
  appointment_minutes integer;
  appointment_amount numeric(12,2);
begin
  if not public.is_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;

  select * into request_row from public.appointment_requests where id = request_id for update;
  if not found or request_row.status <> 'pending' then
    raise exception 'Pending request not found.' using errcode = 'P0002';
  end if;

  select * into type_row from public.appointment_types where id = request_row.appointment_type_id;
  appointment_minutes := coalesce(request_row.duration, type_row.default_duration);
  appointment_amount := coalesce(request_row.proposed_price, type_row.default_price);

  insert into public.appointments (
    title, description, price, location, is_remote, meeting_url,
    start_date_time, end_date_time, duration, status, appointment_type_id,
    client_id, notes, request_id
  ) values (
    request_row.title, request_row.description, appointment_amount,
    request_row.location, request_row.is_remote, request_row.meeting_url,
    request_row.preferred_start,
    request_row.preferred_start + make_interval(mins => appointment_minutes),
    appointment_minutes, 'approved', request_row.appointment_type_id,
    request_row.client_id, request_row.notes, request_row.id
  ) returning id into created_appointment_id;

  update public.appointment_requests set status = 'approved' where id = request_row.id;
  return created_appointment_id;
end;
$$;

revoke all on function public.approve_appointment_request(uuid) from public, anon;
grant execute on function public.approve_appointment_request(uuid) to authenticated;
