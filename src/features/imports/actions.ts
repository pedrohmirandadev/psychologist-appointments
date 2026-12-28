'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireAdminAction } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { appointmentCreateSchema } from '@/lib/validators';
import type { ActionResult } from '@/lib/action-result';
import { scheduleErrorMessage } from '@/features/appointments/conflict-lookup';

export async function reviewAgendaEntryAction(input: unknown): Promise<ActionResult> {
  const { supabase } = await requireAdminAction();
  const locale = await getRequestLocale();
  const pt = locale === 'pt-BR';
  const parsed = z.object({ entryId: z.string().uuid(), appointment: appointmentCreateSchema }).safeParse(input);
  if (!parsed.success) return { ok: false, error: pt ? 'Confira o cliente, os horários e o valor informados.' : 'Check the client, times and price.' };
  const data = parsed.data;
  const a = data.appointment;
  const { data: entry, error: entryError } = await supabase.from('agenda_import_entries').select('id,appointment_id,original_text,state').eq('id', data.entryId).single();
  if (entryError || !entry) return { ok: false, error: pt ? 'Registro não encontrado.' : 'Entry not found.' };
  const appointment = {
    title: a.title?.trim() || null, client_id: a.clientId, client_name: a.clientName,
    start_date_time: a.startDateTime, end_date_time: a.endDateTime, duration: a.duration,
    price: a.price, status: a.status, is_remote: a.isRemote, location: a.location || null,
    modality_confirmed: true, price_confirmed: true, notes: a.notes || null,
  };
  let error;
  if (entry.appointment_id) {
    // Existing records keep their client link; name changes go through the client directory.
    const { client_name: ignored, ...row } = appointment;
    void ignored;
    const result = await supabase.from('appointments').update({ ...row, notes: `${a.notes || ''}\nOriginal AGENDA: ${entry.original_text}` }).eq('id', entry.appointment_id).select('id').single();
    error = result.error;
  } else {
    const result = await supabase.rpc('resolve_agenda_entry', { entry_id: entry.id, appointment_data: appointment });
    error = result.error;
  }
  if (error) {
    const conflict = await scheduleErrorMessage(supabase, error, { start: a.startDateTime, end: a.endDateTime, excludeId: entry.appointment_id ?? undefined, locale });
    return { ok: false, error: conflict ?? (pt ? 'Não foi possível salvar. Confira o cliente e os horários.' : 'Could not save. Check the client and times.') };
  }
  for (const path of ['/imports', '/calendar', '/appointments', '/dashboard', '/clients', '/billing', '/reports']) revalidatePath(path);
  return { ok: true };
}

export async function preserveImportNoteAction(input: unknown) {
  const { supabase } = await requireAdminAction();
  const id = z.string().uuid().parse(input);
  const { error } = await supabase.from('agenda_import_entries').update({ state: 'note', reason: 'Preservado como anotação após revisão.' }).eq('id', id).eq('state', 'review');
  if (error) throw new Error(error.message);
  revalidatePath('/imports'); revalidatePath('/dashboard');
}
