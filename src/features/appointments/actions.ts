'use server';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import {
  appointmentCreateSchema,
  appointmentRequestSchema,
  appointmentTypeSchema,
  blockedSlotSchema,
  availabilityRuleSchema,
  appointmentScheduleSchema,
} from '@/lib/validators';
import { revalidatePath } from 'next/cache';
import { getCurrentProfile, requireAdminAction } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';

export async function createAppointmentTypeAction(input: unknown) {
  const data = appointmentTypeSchema.parse(input);
  await requireAdminAction();
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.from('appointment_types').insert({
    name: data.name,
    description: data.description ?? null,
    default_duration: data.defaultDuration,
    default_price: data.defaultPrice,
    color: data.color,
  });

  if (error) throw new Error(error.message);
  revalidatePath('/settings');
  return { ok: true };
}

export async function requestAppointmentAction(input: unknown) {
  const data = appointmentRequestSchema.parse(input);
  const { supabase, user, profile } = await getCurrentProfile();
  const userId = user?.id;
  if (!userId) throw new Error('Usuário não autenticado.');

  let { data: client, error: lookupError } = await supabase.from('clients').select('id').eq('profile_id', userId).maybeSingle();
  if (lookupError) throw new Error(lookupError.message);
  if (!client) {
    const result = await supabase.from('clients').insert({ profile_id: userId, full_name: profile?.full_name || user.email || 'Cliente', phone: profile?.phone ?? null, email: user.email }).select('id').single();
    if (result.error?.code === '23505') {
      const existing = await supabase.from('clients').select('id').eq('profile_id', userId).single();
      client = existing.data;
      lookupError = existing.error;
    } else { client = result.data; lookupError = result.error; }
    if (lookupError || !client) throw new Error('Não foi possível localizar seu cadastro de cliente.');
  }

  const { error } = await supabase.from('appointment_requests').insert({
    appointment_type_id: data.appointmentTypeId,
    client_id: client.id,
    title: data.title,
    description: data.description ?? null,
    notes: data.notes ?? null,
    preferred_start: data.preferredStart,
    duration: data.duration ?? null,
    is_remote: data.isRemote,
    location: data.location ?? null,
    meeting_url: data.meetingUrl || null,
    proposed_price: data.price ?? null,
    status: 'pending',
    proposed_by: userId,
  });

  if (error) throw new Error(error.message);
  revalidatePath('/appointments');
  return { ok: true };
}

export async function createAppointmentAction(input: unknown) {
  const { supabase } = await requireAdminAction();
  const pt = (await getRequestLocale()) === 'pt-BR';
  const parsed = appointmentCreateSchema.safeParse(input);
  if (!parsed.success) throw new Error(pt ? 'Confira o nome do cliente, os horários e os valores informados.' : 'Check the client name, times and prices.');
  const data = parsed.data;

  const { data: id, error } = await supabase.rpc('create_appointment_with_client', { appointment_data: {
    title: data.title,
    description: data.description ?? null,
    location: data.location ?? null,
    appointment_type_id: data.appointmentTypeId ?? null,
    client_id: data.clientId ?? null,
    client_name: data.clientName ?? null,
    start_date_time: data.startDateTime,
    end_date_time: data.endDateTime,
    duration: data.duration ?? 60,
    price: data.price ?? 0,
    is_remote: data.isRemote,
    meeting_url: data.meetingUrl ?? null,
    notes: data.notes ?? null,
    status: data.status,
  } });

  if (error) {
    if (error.message.includes('CLIENT_NAME_AMBIGUOUS')) throw new Error(pt ? 'Há mais de um cliente com esse nome. Selecione o cadastro correto nas sugestões.' : 'More than one client has this name. Choose the correct record from the suggestions.');
    if (error.message.includes('CLIENT_NOT_FOUND')) throw new Error(pt ? 'Cliente não encontrado. Busque o nome novamente.' : 'Client not found. Search for the name again.');
    if (error.code === '23P01') throw new Error(pt ? 'Esse horário já está reservado. Escolha outro horário.' : 'This time is already booked. Choose another time.');
    if (error.message.includes('unavailable period')) throw new Error(pt ? 'Esse horário está bloqueado na agenda.' : 'This time is blocked in the calendar.');
    throw new Error(pt ? 'Não foi possível criar o atendimento. Confira os dados e tente novamente.' : 'Could not create the appointment. Check the details and try again.');
  }
  for (const path of ['/calendar', '/dashboard', '/appointments', '/clients', '/reports']) revalidatePath(path);
  return { ok: true, id };
}

export async function blockSlotAction(input: unknown) {
  const data = blockedSlotSchema.parse(input);
  const { supabase, user } = await requireAdminAction();

  const { error } = await supabase.from('blocked_slots').insert({
    title: data.title,
    reason: data.reason ?? null,
    start_at: data.startAt,
    end_at: data.endAt,
    recurrence_rule: data.recurrenceRule ?? null,
    timezone: data.timezone,
    created_by: user.id,
  });

  if (error) throw new Error(error.message);
  revalidatePath('/availability');
  return { ok: true };
}

export async function createAvailabilityRuleAction(input: unknown) {
  const data = availabilityRuleSchema.parse(input);
  const { supabase, user } = await requireAdminAction();

  const { error } = await supabase.from('availability_rules').insert({
    weekday: data.weekday,
    start_time: data.startTime,
    end_time: data.endTime,
    timezone: data.timezone,
    created_by: user.id,
  });
  if (error) throw new Error(error.message);
  revalidatePath('/availability');
  return { ok: true };
}

export async function updateAppointmentStatusAction(id: string, status: 'approved' | 'rejected' | 'completed' | 'cancelled') {
  const { supabase } = await requireAdminAction();
  const { error } = await supabase.from('appointments').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/appointments');
  revalidatePath('/calendar');
  revalidatePath('/dashboard');
  revalidatePath('/reports');
}

export async function updateAppointmentScheduleAction(input: unknown) {
  const data = appointmentScheduleSchema.parse(input);
  const { supabase } = await requireAdminAction();
  const start = new Date(data.startDateTime);
  const end = new Date(start.getTime() + data.duration * 60_000);
  const { error } = await supabase.from('appointments').update({
    start_date_time: start.toISOString(),
    end_date_time: end.toISOString(),
    duration: data.duration,
  }).eq('id', data.id);
  if (error) throw new Error(error.message);
  revalidatePath('/calendar');
  revalidatePath('/appointments');
  revalidatePath('/dashboard');
}

export async function updateAppointmentRequestAction(id: string, status: 'approved' | 'rejected' | 'cancelled') {
  const { supabase } = await requireAdminAction();
  if (status === 'approved') {
    const { error } = await (supabase as any).rpc('approve_appointment_request', { request_id: id });
    if (error) throw new Error(error.message);
    revalidatePath('/calendar');
    revalidatePath('/dashboard');
    revalidatePath('/reports');
    revalidatePath('/appointments');
    return;
  }
  const { error } = await supabase.from('appointment_requests').update({ status }).eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/appointments');
}
