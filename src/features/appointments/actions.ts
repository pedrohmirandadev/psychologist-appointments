'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import type { ActionResult } from '@/lib/action-result';
import { getCurrentProfile, requireAdminAction } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import {
  appointmentCreateSchema,
  appointmentRequestSchema,
  appointmentScheduleSchema,
  appointmentUpdateSchema,
  availabilityRuleSchema,
  blockedSlotSchema,
} from '@/lib/validators';
import { isBlockedPeriod, isBookingConflict, scheduleErrorMessage } from './conflict-lookup';

const APPOINTMENT_PATHS = ['/calendar', '/dashboard', '/appointments', '/clients', '/reports', '/billing', '/imports'];
function refreshAppointments() { for (const path of APPOINTMENT_PATHS) revalidatePath(path); }

const failure = (error: string) => ({ ok: false as const, error });

/** Admin session and language; `context` is null when the person may not manage appointments. */
async function adminRequest() {
  const locale = await getRequestLocale();
  const pt = locale === 'pt-BR';
  const context = await requireAdminAction().catch(() => null);
  const denied = failure(pt ? 'Sua sessão expirou ou não tem permissão de administrador. Entre novamente.' : 'Your session expired or lacks administrator access. Sign in again.');
  return { locale, pt, context, denied };
}

export async function requestAppointmentAction(input: unknown): Promise<ActionResult> {
  const pt = (await getRequestLocale()) === 'pt-BR';
  const parsed = appointmentRequestSchema.safeParse(input);
  if (!parsed.success) return failure(pt ? 'Confira o serviço, a data e os valores informados.' : 'Check the service, date and price.');
  const data = parsed.data;
  const { supabase, user, profile } = await getCurrentProfile();
  if (!user) return failure(pt ? 'Sua sessão expirou. Entre novamente para continuar.' : 'Your session expired. Sign in again to continue.');
  const noClient = failure(pt ? 'Não foi possível localizar seu cadastro de cliente.' : 'Could not find your client record.');

  const lookup = await supabase.from('clients').select('id').eq('profile_id', user.id).maybeSingle();
  if (lookup.error) return noClient;
  let client = lookup.data;
  if (!client) {
    const created = await supabase.from('clients').insert({ profile_id: user.id, full_name: profile?.full_name || user.email || 'Cliente', phone: profile?.phone ?? null, email: user.email }).select('id').single();
    client = created.error?.code === '23505'
      ? (await supabase.from('clients').select('id').eq('profile_id', user.id).single()).data
      : created.data;
    if (!client) return noClient;
  }

  const { error } = await supabase.from('appointment_requests').insert({
    appointment_type_id: data.appointmentTypeId,
    client_id: client.id,
    title: data.title ?? null,
    description: data.description ?? null,
    notes: data.notes ?? null,
    preferred_start: data.preferredStart,
    duration: data.duration ?? null,
    is_remote: data.isRemote,
    location: data.isRemote ? null : data.location || null,
    meeting_url: data.isRemote ? data.meetingUrl || null : null,
    proposed_price: data.price ?? null,
    status: 'pending',
    proposed_by: user.id,
  });
  if (error) {
    // Clients never learn who holds the time.
    if (isBookingConflict(error)) return failure(pt ? 'Esse horário já está reservado. Escolha outro horário.' : 'This time is already booked. Choose another time.');
    if (isBlockedPeriod(error)) return failure(pt ? 'A clínica não atende nesse horário. Escolha outro horário.' : 'The clinic is unavailable at this time. Choose another time.');
    if (error.message.includes('outside clinic availability')) return failure(pt ? 'Esse horário fica fora do atendimento da clínica. Escolha outro horário.' : 'This time is outside clinic hours. Choose another time.');
    return failure(pt ? 'Não foi possível enviar o pedido. Tente novamente.' : 'Could not send the request. Try again.');
  }
  revalidatePath('/appointments');
  return { ok: true };
}

export async function createAppointmentAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const { locale, pt, context, denied } = await adminRequest();
  if (!context) return denied;
  const { supabase } = context;
  const parsed = appointmentCreateSchema.safeParse(input);
  if (!parsed.success) return failure(pt ? 'Confira o nome do cliente, os horários e os valores informados.' : 'Check the client name, times and prices.');
  const data = parsed.data;

  const { data: id, error } = await supabase.rpc('create_appointment_with_client', { appointment_data: {
    title: data.title ?? null,
    description: data.description ?? null,
    location: data.location ?? null,
    appointment_type_id: data.appointmentTypeId ?? null,
    client_id: data.clientId ?? null,
    client_name: data.clientName ?? null,
    start_date_time: data.startDateTime,
    end_date_time: data.endDateTime,
    duration: data.duration ?? 60,
    price: data.price,
    is_remote: data.isRemote,
    meeting_url: data.meetingUrl ?? null,
    notes: data.notes ?? null,
    status: data.status,
  } });

  if (error) {
    if (error.message.includes('CLIENT_NAME_AMBIGUOUS')) return failure(pt ? 'Há mais de um cliente com esse nome. Selecione o cadastro correto nas sugestões.' : 'More than one client has this name. Choose the correct record from the suggestions.');
    if (error.message.includes('CLIENT_NOT_FOUND')) return failure(pt ? 'Cliente não encontrado. Busque o nome novamente.' : 'Client not found. Search for the name again.');
    return failure(await scheduleErrorMessage(supabase, error, { start: data.startDateTime, end: data.endDateTime, locale })
      ?? (pt ? 'Não foi possível criar o atendimento. Confira os dados e tente novamente.' : 'Could not create the appointment. Check the details and try again.'));
  }
  refreshAppointments();
  return { ok: true, id };
}

/** Changes only the fields it receives. A price or a format sent here becomes confirmed. */
export async function updateAppointmentAction(input: unknown): Promise<ActionResult> {
  const { locale, pt, context, denied } = await adminRequest();
  if (!context) return denied;
  const { supabase } = context;
  const parsed = appointmentUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return failure(parsed.error.issues.some((issue) => issue.path[0] === 'notes')
      ? (pt ? 'As observações passam do limite de 2.000 caracteres.' : 'Notes are over the 2,000 character limit.')
      : (pt ? 'Confira o cliente, os horários, o link e os valores informados.' : 'Check the client, times, link and price.'));
  }
  const { id, ...data } = parsed.data;
  const start = data.startDateTime ? new Date(data.startDateTime) : null;
  const end = start && data.duration ? new Date(start.getTime() + data.duration * 60_000) : null;
  const row = {
    ...(data.title !== undefined && { title: data.title }),
    ...(data.clientId !== undefined && { client_id: data.clientId }),
    ...(data.appointmentTypeId !== undefined && { appointment_type_id: data.appointmentTypeId }),
    ...(start && end && { start_date_time: start.toISOString(), end_date_time: end.toISOString(), duration: data.duration }),
    ...(data.price !== undefined && { price: data.price, price_confirmed: true }),
    ...(data.isRemote !== undefined && { is_remote: data.isRemote, modality_confirmed: true }),
    ...(data.location !== undefined && { location: data.location || null }),
    ...(data.meetingUrl !== undefined && { meeting_url: data.meetingUrl }),
    ...(data.notes !== undefined && { notes: data.notes }),
  };
  if (!Object.keys(row).length) return { ok: true };

  const { data: saved, error } = await supabase.from('appointments').update(row).eq('id', id).in('status', ['pending', 'approved', 'completed']).select('id');
  if (error) {
    if (error.code === '23503') return failure(pt ? 'O cliente ou o serviço escolhido não existe mais. Atualize a página.' : 'The chosen client or service no longer exists. Refresh the page.');
    return failure(await scheduleErrorMessage(supabase, error, { start, end, excludeId: id, locale })
      ?? (pt ? 'Não foi possível salvar as alterações. Tente novamente.' : 'Could not save the changes. Try again.'));
  }
  if (!saved?.length) return failure(staleMessage(pt));
  refreshAppointments();
  return { ok: true };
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

const staleMessage = (pt: boolean) => (pt
  ? 'Este atendimento não foi encontrado ou já mudou de situação. Atualize a página.'
  : 'This appointment was not found or its status already changed. Refresh the page.');

/** Situations each status can be reached from. */
const STATUS_ORIGINS = {
  approved: ['pending'], rejected: ['pending'], completed: ['approved'], cancelled: ['pending', 'approved'],
} as const;
const statusChangeSchema = z.object({ id: z.string().uuid(), status: z.enum(['approved', 'rejected', 'completed', 'cancelled']) });

export async function updateAppointmentStatusAction(id: string, status: 'approved' | 'rejected' | 'completed' | 'cancelled'): Promise<ActionResult> {
  const { locale, pt, context, denied } = await adminRequest();
  if (!context) return denied;
  const { supabase } = context;
  const parsed = statusChangeSchema.safeParse({ id, status });
  if (!parsed.success) return failure(staleMessage(pt));
  const { data, error } = await supabase.from('appointments').update({ status: parsed.data.status })
    .eq('id', parsed.data.id).in('status', [...STATUS_ORIGINS[parsed.data.status]]).select('id');
  if (error) {
    const { data: current } = await supabase.from('appointments').select('start_date_time,end_date_time').eq('id', parsed.data.id).maybeSingle();
    return failure(await scheduleErrorMessage(supabase, error, { start: current?.start_date_time, end: current?.end_date_time, excludeId: parsed.data.id, locale })
      ?? (pt ? 'Não foi possível atualizar o atendimento. Tente novamente.' : 'Could not update the appointment. Try again.'));
  }
  if (!data?.length) return failure(staleMessage(pt));
  refreshAppointments();
  return { ok: true };
}

export async function updateAppointmentScheduleAction(input: unknown): Promise<ActionResult> {
  const { locale, pt, context, denied } = await adminRequest();
  if (!context) return denied;
  const { supabase } = context;
  const parsed = appointmentScheduleSchema.safeParse(input);
  if (!parsed.success) return failure(pt ? 'Horário inválido. A duração deve ficar entre 15 e 480 minutos.' : 'Invalid time. Duration must be between 15 and 480 minutes.');
  const { id, duration } = parsed.data;
  const start = new Date(parsed.data.startDateTime);
  const end = new Date(start.getTime() + duration * 60_000);
  const { data, error } = await supabase.from('appointments').update({
    start_date_time: start.toISOString(),
    end_date_time: end.toISOString(),
    duration,
  }).eq('id', id).in('status', ['pending', 'approved', 'completed']).select('id');
  if (error) {
    return failure(await scheduleErrorMessage(supabase, error, { start, end, excludeId: id, locale })
      ?? (pt ? 'Não foi possível alterar o horário. Tente novamente.' : 'Could not reschedule the appointment. Try again.'));
  }
  if (!data?.length) return failure(staleMessage(pt));
  refreshAppointments();
  return { ok: true };
}

const requestChangeSchema = z.object({ id: z.string().uuid(), status: z.enum(['approved', 'rejected', 'cancelled']) });

export async function updateAppointmentRequestAction(id: string, status: 'approved' | 'rejected' | 'cancelled'): Promise<ActionResult> {
  const { locale, pt, context, denied } = await adminRequest();
  if (!context) return denied;
  const { supabase } = context;
  const answered = failure(pt ? 'Este pedido não foi encontrado ou já foi respondido. Atualize a página.' : 'This request was not found or was already answered. Refresh the page.');
  const parsed = requestChangeSchema.safeParse({ id, status });
  if (!parsed.success) return answered;

  if (parsed.data.status === 'approved') {
    const { error } = await supabase.rpc('approve_appointment_request', { request_id: parsed.data.id });
    if (error) {
      if (error.code === 'P0002') return answered;
      const period = isBookingConflict(error) || isBlockedPeriod(error) ? await requestPeriod(supabase, parsed.data.id) : {};
      return failure(await scheduleErrorMessage(supabase, error, { ...period, locale })
        ?? (pt ? 'Não foi possível aprovar o pedido. Tente novamente.' : 'Could not approve the request. Try again.'));
    }
  } else {
    const { data, error } = await supabase.from('appointment_requests').update({ status: parsed.data.status }).eq('id', parsed.data.id).eq('status', 'pending').select('id');
    if (error) return failure(pt ? 'Não foi possível atualizar o pedido. Tente novamente.' : 'Could not update the request. Try again.');
    if (!data?.length) return answered;
  }
  refreshAppointments();
  return { ok: true };
}

/** Time a request would occupy; without its own duration, the service's applies (as in the database). */
async function requestPeriod(supabase: Awaited<ReturnType<typeof requireAdminAction>>['supabase'], id: string): Promise<{ start?: Date; end?: Date }> {
  const { data: request } = await supabase.from('appointment_requests').select('preferred_start,duration,appointment_type_id').eq('id', id).maybeSingle();
  if (!request) return {};
  let minutes = request.duration;
  if (!minutes) {
    const { data: type } = await supabase.from('appointment_types').select('default_duration').eq('id', request.appointment_type_id).maybeSingle();
    minutes = type?.default_duration ?? 60;
  }
  const start = new Date(request.preferred_start);
  return { start, end: new Date(start.getTime() + (minutes ?? 60) * 60_000) };
}
