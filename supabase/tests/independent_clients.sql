-- Run as the database owner. Every test record and role change is rolled back.
begin;
select set_config('request.jwt.claim.sub', (select id::text from public.profiles where role = 'admin' limit 1), true);
set local role authenticated;

do $$
declare
  test_name text := '__CHECK_CLIENT_' || gen_random_uuid()::text;
  failed_name text := '__CHECK_ROLLBACK_' || gen_random_uuid()::text;
  appointment_id uuid;
  client_id uuid;
  second_id uuid;
  payload jsonb;
  starts_at timestamptz;
begin
  if not public.is_admin() then raise exception 'Test requires an existing administrator.'; end if;
  starts_at := greatest(now() + interval '30 days', (select max(end_date_time) + interval '1 day' from public.appointments));
  payload := jsonb_build_object('title', 'Temporary transaction test', 'client_name', test_name,
    'start_date_time', starts_at, 'end_date_time', starts_at + interval '1 hour', 'duration', 60, 'price', 100);
  appointment_id := public.create_appointment_with_client(payload);
  select a.client_id into client_id from public.appointments a where a.id = appointment_id;
  if not exists (select 1 from public.clients c where c.id = client_id and c.full_name = test_name and c.profile_id is null) then
    raise exception 'Name-only creation unexpectedly requires a login.';
  end if;

  second_id := public.create_appointment_with_client(payload || jsonb_build_object('client_name', '  ' || lower(test_name) || '  ',
    'start_date_time', starts_at + interval '1 hour', 'end_date_time', starts_at + interval '2 hours'));
  if (select a.client_id from public.appointments a where a.id = second_id) <> client_id then
    raise exception 'An existing name was duplicated.';
  end if;

  begin
    perform public.create_appointment_with_client(payload || jsonb_build_object('client_name', failed_name));
    raise exception 'Overlapping appointment unexpectedly succeeded.';
  exception when exclusion_violation then null;
  end;
  if exists (select 1 from public.clients where full_name = failed_name) then
    raise exception 'Failed appointment left an orphan client.';
  end if;

  insert into public.clients(full_name) values (test_name);
  begin
    perform public.create_appointment_with_client(payload || jsonb_build_object('start_date_time', starts_at + interval '2 hours', 'end_date_time', starts_at + interval '3 hours'));
    raise exception 'Ambiguous names unexpectedly selected an arbitrary client.';
  exception when check_violation then
    if sqlerrm <> 'CLIENT_NAME_AMBIGUOUS' then raise; end if;
  end;
  perform public.create_appointment_with_client(payload || jsonb_build_object('client_id', client_id,
    'start_date_time', starts_at + interval '2 hours', 'end_date_time', starts_at + interval '3 hours'));

  update public.clients set phone = '(11) 99999-0000', cpf = '52998224725', default_remote_price = 180, default_onsite_price = 200 where id = client_id;
  if not exists (select 1 from public.clients c where c.id = client_id and c.phone = '(11) 99999-0000' and c.default_remote_price = 180) then
    raise exception 'Client details were not saved.';
  end if;
end;
$$;

reset role;
-- Simulate the linked account as a regular client inside this isolated transaction.
update public.profiles set role = 'client' where id = auth.uid();
set local role authenticated;
do $$
begin
  if not exists (select 1 from public.clients where profile_id = auth.uid()) then raise exception 'Own linked client is inaccessible.'; end if;
  if exists (select 1 from public.clients where profile_id is distinct from auth.uid()) then raise exception 'Another client record leaked through RLS.'; end if;
  if exists (select 1 from public.appointments a where a.client_id not in (select id from public.clients where profile_id = auth.uid())) then
    raise exception 'Another client appointment leaked through RLS.';
  end if;
  begin
    perform public.create_appointment_with_client('{}'::jsonb);
    raise exception 'Non-administrator created an appointment.';
  exception when insufficient_privilege then null;
  end;
  update public.clients set full_name = 'Unauthorized edit' where profile_id = auth.uid();
  if found then raise exception 'Non-administrator edited a protected client record.'; end if;
end;
$$;

reset role;
set local role anon;
do $$
begin
  begin
    perform public.create_appointment_with_client('{}'::jsonb);
    raise exception 'Anonymous role executed the appointment function.';
  exception when insufficient_privilege then null;
  end;
end;
$$;

rollback;
