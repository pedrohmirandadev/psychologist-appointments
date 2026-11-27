'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { requireAdminAction } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { appointmentCreateSchema } from '@/lib/validators';

export async function reviewAgendaEntryAction(input: unknown) {
  const { supabase } = await requireAdminAction();
  const pt = (await getRequestLocale()) === 'pt-BR';
  const data = z.object({ entryId: z.string().uuid(), appointment: appointmentCreateSchema }).parse(input);
  const a = data.appointment;
  const { data: entry, error: entryError } = await supabase.from('agenda_import_entries').select('id,appointment_id,original_text,state').eq('id', data.entryId).single();
  if (entryError || !entry) throw new Error(pt ? 'Registro não encontrado.' : 'Entry not found.');
  const appointment = {
    title: a.title, client_id: a.clientId, client_name: a.clientName,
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
  if (error) throw new Error(error.code === '23P01' ? (pt ? 'Este horário se sobrepõe a outro atendimento. Ajuste a duração ou a data.' : 'This time overlaps another session. Adjust duration or date.') : (pt ? 'Não foi possível salvar. Confira o cliente e os horários.' : 'Could not save. Check the client and times.'));
  for (const path of ['/imports', '/calendar', '/appointments', '/dashboard', '/clients', '/billing', '/reports']) revalidatePath(path);
}

export async function preserveImportNoteAction(input: unknown) {
  const { supabase } = await requireAdminAction();
  const id = z.string().uuid().parse(input);
  const { error } = await supabase.from('agenda_import_entries').update({ state: 'note', reason: 'Preservado como anotação após revisão.' }).eq('id', id).eq('state', 'review');
  if (error) throw new Error(error.message);
  revalidatePath('/imports'); revalidatePath('/dashboard');
}
