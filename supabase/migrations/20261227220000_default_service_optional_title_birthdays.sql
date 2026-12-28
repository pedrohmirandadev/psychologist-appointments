-- Services: one default service, and an optional format (online / on-site).
alter table public.appointment_types
  add column if not exists is_default boolean not null default false,
  add column if not exists is_remote boolean;
comment on column public.appointment_types.is_remote is 'true = online, false = on-site, null = either';
alter table public.appointment_types alter column default_duration set default 60;
create unique index if not exists appointment_types_single_default
  on public.appointment_types (is_default) where is_default;

-- Marking a service as default clears the previous one in the same statement.
create or replace function public.keep_single_default_appointment_type()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  update public.appointment_types set is_default = false where is_default and id <> new.id;
  return new;
end;
$$;
drop trigger if exists trg_single_default_appointment_type on public.appointment_types;
create trigger trg_single_default_appointment_type
before insert or update of is_default on public.appointment_types
for each row when (new.is_default) execute function public.keep_single_default_appointment_type();

-- Titles are optional; the app shows "client - service" when there is none.
alter table public.appointments alter column title drop not null;
alter table public.appointment_requests alter column title drop not null;

-- The birthday always follows the birth date, whichever flow saves the client
-- (form, intake webhook, spreadsheet). Day/month without a year stay editable.
create or replace function public.fill_client_birthday()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.birth_date is not null then
    new.birthday_month := extract(month from new.birth_date);
    new.birthday_day := extract(day from new.birth_date);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_fill_client_birthday on public.clients;
create trigger trg_fill_client_birthday
before insert or update on public.clients
for each row execute function public.fill_client_birthday();
update public.clients set birth_date = birth_date where birth_date is not null;

-- Same function as before, with an optional title.
create or replace function public.create_appointment_with_client(appointment_data jsonb)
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
    or amount < 0 or char_length(btrim(coalesce(appointment_data->>'title', ''))) > 160 then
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
    nullif(btrim(appointment_data->>'title'), ''), appointment_data->>'description', amount,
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
