import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { readAll } from '@/lib/read-all';
import { appointmentTitle } from '@/features/appointments/title';
import type { Database } from '@/types/database';
import type { CalendarEvent, CalendarLocale, CalendarSlice } from './types';
import { calendarInstant, expandCalendarBlocks, twoWeekRange } from './ranges';

type Supabase = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type AppointmentRow = Omit<Database['public']['Tables']['appointments']['Row'], 'duration' | 'created_at' | 'updated_at'>;
type BlockRow = Database['public']['Tables']['blocked_slots']['Row'];

/** Name as written in the spreadsheet, kept in imported titles ("Sessão · Ana"). */
const importedName = (title: string | null) => title?.match(/^Sessão · (.+)$/)?.[1];

export async function readCalendarData(supabase: Supabase, locale: CalendarLocale, range?: { startDate: string; endDate: string }) {
  let appointmentsQuery = supabase.from('appointments').select('id,title,description,notes,location,is_remote,meeting_url,start_date_time,end_date_time,status,price,appointment_type_id,client_id,modality_confirmed,price_confirmed');
  let blocksQuery = supabase.from('blocked_slots').select('id,title,start_at,end_at,recurrence_rule,timezone');
  if (range) {
    const start = calendarInstant(range.startDate).toISOString();
    const end = calendarInstant(range.endDate).toISOString();
    appointmentsQuery = appointmentsQuery.lt('start_date_time', end).gt('end_date_time', start);
    blocksQuery = blocksQuery.lt('start_at', end).or(`end_at.gt.${start},recurrence_rule.not.is.null`);
  }
  const [appointments, blocks, types, clients] = await Promise.all([
    readAll<AppointmentRow>(appointmentsQuery.order('start_date_time').order('id')),
    readAll<Pick<BlockRow, 'id' | 'title' | 'start_at' | 'end_at' | 'recurrence_rule' | 'timezone'>>(blocksQuery.order('start_at').order('id')),
    readAll<{ id: string; name: string; color: string }>(supabase.from('appointment_types').select('id,name,color').order('id')),
    readAll<{ id: string; full_name: string }>(supabase.from('clients').select('id,full_name').order('id')),
  ]);
  const pt = locale === 'pt-BR';
  const defaultType = pt ? 'Atendimento' : 'Appointment';
  const typeMap = new Map(types.map((type) => [type.id, type]));
  const clientMap = new Map(clients.map((client) => [client.id, client.full_name]));
  const currency = new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' });
  const events: CalendarEvent[] = appointments.map((appointment) => {
    const type = typeMap.get(appointment.appointment_type_id ?? '');
    const person = clientMap.get(appointment.client_id) ?? (pt ? 'Cliente' : 'Client');
    const rawTitle = appointment.title?.trim() || null;
    return {
      id: appointment.id, title: appointmentTitle({ title: rawTitle, client: person, service: type?.name }), rawTitle,
      clientId: appointment.client_id, appointmentTypeId: appointment.appointment_type_id,
      priceValue: Number(appointment.price), priceConfirmed: appointment.price_confirmed,
      start: new Date(appointment.start_date_time), end: new Date(appointment.end_date_time), status: appointment.status,
      type: type?.name ?? defaultType,
      typeColor: type?.color,
      person,
      price: appointment.price_confirmed ? currency.format(Number(appointment.price)) : (pt ? 'Valor a confirmar' : 'Price unconfirmed'),
      description: appointment.description, notes: appointment.notes, location: appointment.location,
      meetingUrl: appointment.meeting_url, isRemote: appointment.is_remote, modalityConfirmed: appointment.modality_confirmed,
      importReviewUrl: `/imports?state=imported&q=${encodeURIComponent(importedName(rawTitle) ?? person)}`,
    };
  });
  const expanded = range
    ? expandCalendarBlocks(blocks, calendarInstant(range.startDate), calendarInstant(range.endDate))
    : expandCalendarBlocks(blocks, new Date(Date.now() - 7 * 86_400_000), new Date(Date.now() + 370 * 86_400_000));
  return { events, blocks: expanded, filterOptions: { types: [...new Set([defaultType, ...types.map((type) => type.name)])].sort(), people: [...new Set(clients.map((client) => client.full_name))].sort() } };
}

export async function readCalendarWeeks(supabase: Supabase, locale: CalendarLocale, startDate: string): Promise<CalendarSlice> {
  const range = twoWeekRange(startDate);
  const data = await readCalendarData(supabase, locale, range);
  return { ...range, events: data.events, blocks: data.blocks };
}
