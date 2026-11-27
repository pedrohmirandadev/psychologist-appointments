begin;
select set_config('request.jwt.claim.sub',(select id::text from public.profiles where role='admin' order by created_at limit 1),true);
set local role authenticated;
do $$
declare customer uuid; event_id uuid; closing uuid; second_closing uuid; failed boolean := false;
begin
  insert into public.clients(full_name) values('__CHECK_CLINIC_WORKFLOWS__') returning id into customer;
  insert into public.appointments(title,client_id,start_date_time,end_date_time,duration,status,price,price_confirmed)
  values('__CHECK_CLINIC_WORKFLOWS__',customer,'2060-01-12T10:00:00-03:00','2060-01-12T11:00:00-03:00',60,'completed',120,false) returning id into event_id;
  begin perform public.create_client_closing(customer,'2060-01-01');
  exception when others then
    if sqlerrm not like '%UNCONFIRMED_PRICES%' then raise; end if; failed := true;
  end;
  if not failed then raise exception 'Unconfirmed prices were billed'; end if;
  update public.appointments set price_confirmed=true where id=event_id;
  closing:=public.create_client_closing(customer,'2060-01-01');
  second_closing:=public.create_client_closing(customer,'2060-01-01');
  if second_closing<>closing then raise exception 'Duplicate closing'; end if;
  if not exists(select 1 from public.client_closings where id=closing and total=120 and session_count=1 and jsonb_array_length(sessions)=1) then raise exception 'Incorrect closing'; end if;
  perform public.update_client_closing(closing,'{"paid_amount":60,"paid_at":"2060-01-15","bank":"test","invoice_number":"TEST","notes":"test"}');
  if not exists(select 1 from public.client_closings where id=closing and total-paid_amount=60) then raise exception 'Incorrect partial payment'; end if;
  failed:=false;
  begin perform public.update_client_closing(closing,'{"paid_amount":121,"paid_at":"2060-01-15"}');
  exception when check_violation then failed:=true; end;
  if not failed then raise exception 'Overpayment accepted'; end if;
  failed:=false;
  begin update public.client_closings set total=999 where id=closing;
  exception when insufficient_privilege then failed:=true; end;
  if not failed then raise exception 'Snapshot was editable'; end if;
  update public.appointments set price=150 where id=event_id;
  if not exists(select 1 from public.client_closings where id=closing and total=120) then raise exception 'Snapshot changed with appointment'; end if;
end $$;
reset role;
update public.profiles set role='client' where id=current_setting('request.jwt.claim.sub')::uuid;
set local role authenticated;
do $$
begin
  if exists(select 1 from public.agenda_imports) or exists(select 1 from public.agenda_import_entries)
    or exists(select 1 from public.client_closings) or exists(select 1 from public.birthday_reminders)
    or exists(select 1 from public.onsite_days) then raise exception 'Client can read admin clinic records'; end if;
end $$;
reset role;
do $$
begin
  if has_function_privilege('anon','public.import_agenda_entries(uuid,jsonb)','execute')
    or has_function_privilege('anon','public.create_client_closing(uuid,date)','execute') then raise exception 'Anon has privileged RPC access'; end if;
end $$;
rollback;
