alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.appointment_types enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_requests enable row level security;
alter table public.blocked_slots enable row level security;
alter table public.payments enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  );
$$;

create or replace function public.is_self(user_id uuid)
returns boolean
language sql
stable
as $$
  select auth.uid() = user_id;
$$;

create policy "profiles_select_self_or_admin"
on public.profiles for select
using (public.is_self(id) or public.is_admin());

create policy "profiles_update_self_or_admin"
on public.profiles for update
using (public.is_self(id) or public.is_admin())
with check (public.is_self(id) or public.is_admin());

create policy "appointment_types_select_authenticated"
on public.appointment_types for select
to authenticated
using (true);

create policy "appointment_types_manage_admin"
on public.appointment_types for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "appointments_select_self_or_admin"
on public.appointments for select
to authenticated
using (public.is_admin() or client_id = auth.uid());

create policy "appointments_manage_admin"
on public.appointments for insert
to authenticated
with check (public.is_admin() or client_id = auth.uid());

create policy "appointments_update_self_or_admin"
on public.appointments for update
to authenticated
using (public.is_admin() or client_id = auth.uid())
with check (public.is_admin() or client_id = auth.uid());

create policy "appointments_delete_admin"
on public.appointments for delete
to authenticated
using (public.is_admin());

create policy "requests_select_self_or_admin"
on public.appointment_requests for select
to authenticated
using (public.is_admin() or client_id = auth.uid() or proposed_by = auth.uid());

create policy "requests_insert_self"
on public.appointment_requests for insert
to authenticated
with check (client_id = auth.uid() and proposed_by = auth.uid());

create policy "requests_update_admin"
on public.appointment_requests for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "blocked_slots_select_authenticated"
on public.blocked_slots for select
to authenticated
using (true);

create policy "blocked_slots_manage_admin"
on public.blocked_slots for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

create policy "payments_select_self_or_admin"
on public.payments for select
to authenticated
using (public.is_admin() or client_id = auth.uid());

create policy "payments_manage_admin"
on public.payments for all
to authenticated
using (public.is_admin())
with check (public.is_admin());
