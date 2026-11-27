alter table public.clients
  add column birthday_month smallint check (birthday_month between 1 and 12),
  add column birthday_day smallint check (birthday_day between 1 and 31),
  add column invoice_required boolean not null default false,
  add column billing_day smallint check (billing_day between 1 and 28),
  add column preferred_onsite_weekdays smallint[] not null default '{}',
  add column imported_name_key text;
alter table public.clients add constraint clients_onsite_weekdays_valid
  check (preferred_onsite_weekdays <@ array[0,1,2,3,4,5,6]::smallint[]);
alter table public.clients add constraint clients_birthday_pair
  check ((birthday_month is null) = (birthday_day is null));
create unique index clients_imported_name_key_idx on public.clients(imported_name_key) where imported_name_key is not null;

alter table public.appointments
  add column modality_confirmed boolean not null default true,
  add column price_confirmed boolean not null default true;

create table public.agenda_imports (
  id uuid primary key default gen_random_uuid(),
  source_hash text not null unique,
  filename text not null,
  sheet_name text not null,
  source_data jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create table public.agenda_import_entries (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references public.agenda_imports(id) on delete restrict,
  source_cell text not null,
  original_text text not null,
  proposed_name text,
  proposed_start timestamptz,
  source_metadata jsonb not null default '{}',
  appointment_id uuid references public.appointments(id) on delete set null,
  state text not null default 'review' check (state in ('imported','review','note')),
  reason text,
  unique(import_id, source_cell)
);
create index agenda_entries_state_idx on public.agenda_import_entries(import_id,state);
create index agenda_entries_appointment_idx on public.agenda_import_entries(appointment_id);

create table public.birthday_reminders (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 200),
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  client_id uuid references public.clients(id) on delete set null,
  source_key text unique,
  notes text,
  created_at timestamptz not null default now()
);
create index birthday_reminders_client_idx on public.birthday_reminders(client_id);

create table public.onsite_days (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  start_time time not null,
  end_time time not null check (end_time > start_time),
  location text not null check (length(btrim(location)) between 2 and 250),
  notes text,
  source_key text unique,
  created_at timestamptz not null default now()
);
create index onsite_days_date_idx on public.onsite_days(date);

create table public.client_closings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  period date not null check (extract(day from period) = 1),
  sessions jsonb not null,
  session_count integer not null check (session_count > 0),
  total numeric(12,2) not null check (total >= 0),
  paid_amount numeric(12,2) not null default 0 check (paid_amount between 0 and total),
  paid_at date,
  bank text,
  invoice_required boolean not null default false,
  invoice_number text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(client_id,period),
  check (paid_amount = 0 or paid_at is not null)
);
create trigger client_closings_updated_at before update on public.client_closings
for each row execute function public.set_updated_at();

do $$
declare t text;
begin
  foreach t in array array['agenda_imports','agenda_import_entries','birthday_reminders','onsite_days','client_closings'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('grant select,insert,update,delete on public.%I to authenticated',t);
    execute format('grant all on public.%I to service_role',t);
    execute format('create policy admin_access on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',t);
  end loop;
end $$;

create function public.import_agenda_entries(batch_id uuid, entries jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare e jsonb; entry_id uuid; customer_id uuid; event_id uuid; reason_text text;
  imported_count integer := 0; review_count integer := 0; note_count integer := 0;
begin
  if not public.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if not exists(select 1 from public.agenda_imports where id=batch_id) then raise exception 'Import not found'; end if;
  for e in select value from jsonb_array_elements(entries) loop
    entry_id := null;
    insert into public.agenda_import_entries(import_id,source_cell,original_text,proposed_name,proposed_start,source_metadata,state,reason)
    values(batch_id,e->>'cell',e->>'raw',e->>'name',nullif(e->>'start','')::timestamptz,coalesce(e->'metadata','{}'),coalesce(e->>'state','review'),e->>'reason')
    on conflict(import_id,source_cell) do nothing returning id into entry_id;
    if entry_id is null then continue; end if;
    if e->>'state' = 'note' then note_count:=note_count+1; continue; end if;
    if e->>'reason' is not null then review_count:=review_count+1; continue; end if;
    begin
      select id into customer_id from public.clients where imported_name_key=e->>'name_key';
      if customer_id is null then
        select id into customer_id from public.clients where lower(regexp_replace(btrim(full_name),'\s+',' ','g'))=lower(e->>'name') order by created_at limit 1;
      end if;
      if customer_id is null then
        insert into public.clients(full_name,imported_name_key) values(e->>'name',e->>'name_key') returning id into customer_id;
      end if;
      insert into public.appointments(title,client_id,start_date_time,end_date_time,duration,status,price,is_remote,modality_confirmed,price_confirmed,location,notes)
      values('Sessão · '||(e->>'name'),customer_id,(e->>'start')::timestamptz,(e->>'start')::timestamptz+interval '60 minutes',60,'pending',0,
        e->>'mode' is distinct from 'onsite', e->>'mode' in ('onsite','remote'), false,
        case when e->>'mode'='onsite' then 'Local a confirmar' end,
        'Importado de AGENDA!'||(e->>'cell')||E'\n'||(e->>'raw')||E'\nDuração padrão: 60 min. Valor e situação a confirmar. Não representa confirmação de pagamento.')
      returning id into event_id;
      update public.agenda_import_entries set appointment_id=event_id,state='imported' where id=entry_id;
      imported_count:=imported_count+1;
    exception when exclusion_violation or check_violation or unique_violation then
      get stacked diagnostics reason_text=message_text;
      update public.agenda_import_entries set reason=case when sqlstate='23P01' then 'Horário sobreposto: revise a duração ou a data.' else 'Registro requer revisão: '||reason_text end where id=entry_id;
      review_count:=review_count+1;
    end;
  end loop;
  return jsonb_build_object('imported',imported_count,'review',review_count,'notes',note_count);
end $$;
revoke all on function public.import_agenda_entries(uuid,jsonb) from public,anon;
grant execute on function public.import_agenda_entries(uuid,jsonb) to authenticated;

create function public.resolve_agenda_entry(entry_id uuid, appointment_data jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare entry public.agenda_import_entries%rowtype; event_id uuid;
begin
  if not public.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  select * into entry from public.agenda_import_entries where id=entry_id for update;
  if not found or entry.state <> 'review' then raise exception 'Review entry not found'; end if;
  event_id:=public.create_appointment_with_client(appointment_data || jsonb_build_object('notes',coalesce(appointment_data->>'notes','')||E'\nOriginal: '||entry.original_text));
  update public.agenda_import_entries set state='imported',appointment_id=event_id,reason=null where id=entry_id;
  return event_id;
end $$;
revoke all on function public.resolve_agenda_entry(uuid,jsonb) from public,anon;
grant execute on function public.resolve_agenda_entry(uuid,jsonb) to authenticated;

create function public.create_client_closing(customer_id uuid, month_start date)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare result_id uuid; customer public.clients%rowtype; snapshot jsonb; amount numeric; quantity integer;
begin
  if not public.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  if extract(day from month_start) <> 1 then raise exception 'Invalid month'; end if;
  select * into customer from public.clients where id=customer_id for update;
  if not found then raise exception 'Client not found'; end if;
  select id into result_id from public.client_closings where client_id=customer_id and period=month_start;
  if result_id is not null then return result_id; end if;
  if exists(select 1 from public.appointments where client_id=customer_id and status in ('approved','completed')
    and (start_date_time at time zone 'America/Sao_Paulo')::date >= month_start
    and (start_date_time at time zone 'America/Sao_Paulo')::date < month_start+interval '1 month' and not price_confirmed)
  then raise exception 'UNCONFIRMED_PRICES'; end if;
  select jsonb_agg(jsonb_build_object('id',id,'date',start_date_time,'price',price,'title',title,'is_remote',is_remote,'modality_confirmed',modality_confirmed) order by start_date_time),sum(price),count(*)
  into snapshot,amount,quantity from public.appointments
  where client_id=customer_id and status in ('approved','completed')
    and (start_date_time at time zone 'America/Sao_Paulo')::date >= month_start
    and (start_date_time at time zone 'America/Sao_Paulo')::date < month_start+interval '1 month';
  if quantity=0 then raise exception 'NO_BILLABLE_SESSIONS'; end if;
  insert into public.client_closings(client_id,period,sessions,session_count,total,invoice_required)
  values(customer_id,month_start,snapshot,quantity,amount,customer.invoice_required) returning id into result_id;
  return result_id;
end $$;
revoke all on function public.create_client_closing(uuid,date) from public,anon;
grant execute on function public.create_client_closing(uuid,date) to authenticated;

-- Limit receipt edits to financial metadata; closed session snapshots remain immutable.
create function public.update_client_closing(closing_id uuid, receipt jsonb)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required.' using errcode='42501'; end if;
  update public.client_closings set paid_amount=(receipt->>'paid_amount')::numeric,
    paid_at=nullif(receipt->>'paid_at','')::date, bank=nullif(receipt->>'bank',''),
    invoice_number=nullif(receipt->>'invoice_number',''), notes=nullif(receipt->>'notes','') where id=closing_id;
  if not found then raise exception 'Closing not found'; end if;
end $$;
revoke update,delete on public.client_closings from authenticated;
-- This function is invoker: grant only the editable receipt columns.
grant update(paid_amount,paid_at,bank,invoice_number,notes) on public.client_closings to authenticated;
revoke all on function public.update_client_closing(uuid,jsonb) from public,anon;
grant execute on function public.update_client_closing(uuid,jsonb) to authenticated;
