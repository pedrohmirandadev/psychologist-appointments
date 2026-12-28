import type { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Locale } from '@/lib/i18n';
import { blockedMessage, conflictMessage } from './conflicts';

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type DatabaseError = { code?: string; message: string };

export const isBookingConflict = (error: DatabaseError) => error.code === '23P01';
export const isBlockedPeriod = (error: DatabaseError) => error.message.includes('unavailable period');

/**
 * Explains why a time was refused, naming what occupies it; null when the error is about something else.
 * Administrators only: the message may contain client names.
 */
export async function scheduleErrorMessage(supabase: Supabase, error: DatabaseError, { start, end, excludeId, locale }: {
  start?: string | Date | null; end?: string | Date | null; excludeId?: string; locale: Locale;
}) {
  const booked = isBookingConflict(error);
  if (!booked && !isBlockedPeriod(error)) return null;
  if (!start || !end) return booked ? conflictMessage([], locale) : blockedMessage([], locale);
  const from = new Date(start).toISOString();
  const to = new Date(end).toISOString();

  if (!booked) {
    const { data } = await supabase.from('blocked_slots').select('title,start_at,end_at').lt('start_at', to).gt('end_at', from).order('start_at').limit(3);
    return blockedMessage((data ?? []).map((block) => ({ title: block.title, start: block.start_at, end: block.end_at })), locale);
  }

  let query = supabase.from('appointments').select('id,title,client_id,appointment_type_id,start_date_time,end_date_time')
    .in('status', ['pending', 'approved']).lt('start_date_time', to).gt('end_date_time', from);
  if (excludeId) query = query.neq('id', excludeId);
  const { data } = await query.order('start_date_time').limit(4);
  const rows = data ?? [];
  if (!rows.length) return conflictMessage([], locale);
  const typeIds = rows.flatMap((row) => row.appointment_type_id ? [row.appointment_type_id] : []);
  const [clients, types] = await Promise.all([
    supabase.from('clients').select('id,full_name').in('id', rows.map((row) => row.client_id)),
    typeIds.length ? supabase.from('appointment_types').select('id,name').in('id', typeIds) : { data: [] },
  ]);
  const clientNames = new Map((clients.data ?? []).map((client) => [client.id, client.full_name]));
  const typeNames = new Map((types.data ?? []).map((type) => [type.id, type.name]));
  return conflictMessage(rows.map((row) => ({
    title: row.title, client: clientNames.get(row.client_id), service: typeNames.get(row.appointment_type_id ?? ''),
    start: row.start_date_time, end: row.end_date_time,
  })), locale);
}
