-- Inserts 20 clearly labelled demo appointments over the next four work weeks.
-- Run only after applying all migrations, including independent_clients.
begin;

do $$
declare
  service_row public.appointment_types%rowtype;
  test_client_id uuid;
  inserted_count integer;
  existing_test_count integer;
  needed_count integer;
begin
  select count(*) into existing_test_count
  from public.appointments
  where title like 'TESTE - Agenda Codex %'
    and notes = 'DADO DE TESTE. Excluir após validar o calendário e os relatórios.';

  if existing_test_count >= 20 then
    raise notice 'Found % existing test appointments; nothing to add.', existing_test_count;
    return;
  end if;
  needed_count := 20 - existing_test_count;

  select * into service_row
  from public.appointment_types
  where is_active
  order by default_duration, created_at
  limit 1;

  if not found then
    raise exception 'Create at least one active appointment type before running this seed.';
  end if;

  select id into test_client_id
  from public.clients
  order by created_at
  limit 1;

  if test_client_id is null then
    insert into public.clients(full_name, notes)
    values ('TESTE - Cliente demonstracao', 'Registro de teste; sem conta de acesso.')
    returning id into test_client_id;
  end if;

  with days as (
    select generated_day::date as day
    from generate_series(
      (now() at time zone 'America/Sao_Paulo')::date + 1,
      (now() at time zone 'America/Sao_Paulo')::date + 60,
      interval '1 day'
    ) as generated_day
  ), candidates as (
    select
      (days.day + case extract(isodow from days.day)::integer
        when 1 then time '09:00'
        when 2 then time '11:00'
        when 3 then time '14:00'
        when 4 then time '10:00'
        else time '13:00'
      end) at time zone 'America/Sao_Paulo' as starts_at
    from days
    where extract(isodow from days.day)::integer between 1 and 5
  ), available as (
    select candidates.starts_at
    from candidates
    where not exists (
      select 1 from public.appointments a
      where a.status in ('pending', 'approved')
        and tstzrange(a.start_date_time, a.end_date_time, '[)')
          && tstzrange(candidates.starts_at, candidates.starts_at + make_interval(mins => service_row.default_duration), '[)')
    )
    and not exists (
      select 1 from public.blocked_slots b
      where tstzrange(b.start_at, b.end_at, '[)')
        && tstzrange(candidates.starts_at, candidates.starts_at + make_interval(mins => service_row.default_duration), '[)')
    )
    and not exists (
      select 1 from public.appointments existing_test
      where existing_test.title = format('TESTE - Agenda Codex %s', to_char(candidates.starts_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI'))
    )
    order by candidates.starts_at
    limit needed_count
  ), numbered as (
    select starts_at, row_number() over (order by starts_at) as sequence
    from available
  )
  insert into public.appointments (
    title, description, price, location, is_remote, meeting_url,
    start_date_time, end_date_time, duration, status, appointment_type_id,
    client_id, notes
  )
  select
    format('TESTE - Agenda Codex %s', to_char(numbered.starts_at at time zone 'America/Sao_Paulo', 'DD/MM HH24:MI')),
    'Registro de demonstração; não corresponde a um atendimento real.',
    service_row.default_price,
    case when numbered.sequence % 2 = 0 then 'Sala de teste' else null end,
    numbered.sequence % 2 <> 0,
    null,
    numbered.starts_at,
    numbered.starts_at + make_interval(mins => service_row.default_duration),
    service_row.default_duration,
    case when numbered.sequence % 5 = 0 then 'pending'::public.appointment_status else 'approved'::public.appointment_status end,
    service_row.id,
    test_client_id,
    'DADO DE TESTE. Excluir após validar o calendário e os relatórios.'
  from numbered;

  get diagnostics inserted_count = row_count;
  if inserted_count <> needed_count then
    raise exception 'Only % conflict-free test slots were found; transaction cancelled without inserting any appointments.', inserted_count;
  end if;

  raise notice 'Added % test appointments (now % total). Cleanup: DELETE FROM public.appointments WHERE title LIKE ''TESTE - Agenda Codex %%'' AND notes = ''DADO DE TESTE. Excluir após validar o calendário e os relatórios.'';', inserted_count, existing_test_count + inserted_count;
end;
$$;

commit;
