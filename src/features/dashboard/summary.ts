import { clinicDate } from '../../lib/clinic-date';
import { isActiveStatus, isConfirmedStatus } from '../../lib/status';

export type DashboardAppointment = {
  id: string; title: string; start_date_time: string; end_date_time: string; status: string; price: number | string;
  is_remote: boolean; modality_confirmed: boolean; price_confirmed: boolean; location: string | null; client_id: string;
};
export type BirthdaySource = { id: string; name: string; month: number; day: number };
export type ClientBirthdaySource = { id: string; full_name: string; birth_date: string | null; birthday_month: number | null; birthday_day: number | null };

export function activeAppointments<T extends { status: string }>(rows: T[]) {
  return rows.filter((row) => isActiveStatus(row.status));
}

/** Active sessions that start on the given clinic day, in start order. */
export function appointmentsOn<T extends { status: string; start_date_time: string }>(rows: T[], day = clinicDate()) {
  return activeAppointments(rows)
    .filter((row) => clinicDate(new Date(row.start_date_time)) === day)
    .sort((a, b) => a.start_date_time.localeCompare(b.start_date_time));
}

/** The first active session that has not ended yet. */
export function nextAppointment<T extends { status: string; start_date_time: string; end_date_time: string }>(rows: T[], now = new Date()) {
  return activeAppointments(rows)
    .filter((row) => new Date(row.end_date_time).getTime() > now.getTime())
    .sort((a, b) => a.start_date_time.localeCompare(b.start_date_time))[0] ?? null;
}

/** Sum of approved/completed sessions whose price has been confirmed. Unconfirmed prices are never counted. */
export function confirmedRevenue(rows: { status: string; price: number | string; price_confirmed: boolean }[]) {
  return rows.filter((row) => row.price_confirmed && isConfirmedStatus(row.status)).reduce((sum, row) => sum + Number(row.price), 0);
}

export function pendingCount(rows: { status: string }[]) {
  return rows.filter((row) => row.status === 'pending').length;
}

/** Combines standalone reminders with client birth dates, skipping exact duplicates (same name and day). */
export function mergeBirthdays(reminders: BirthdaySource[], clients: ClientBirthdaySource[]) {
  const merged = [...reminders];
  for (const client of clients) {
    const month = client.birth_date ? Number(client.birth_date.slice(5, 7)) : client.birthday_month;
    const day = client.birth_date ? Number(client.birth_date.slice(8, 10)) : client.birthday_day;
    if (!month || !day) continue;
    const duplicate = merged.some((person) => person.name.toLocaleLowerCase() === client.full_name.toLocaleLowerCase() && person.month === month && person.day === day);
    if (!duplicate) merged.push({ id: client.id, name: client.full_name, month, day });
  }
  return merged;
}

export type SessionPhase = 'past' | 'now' | 'upcoming';
export function sessionPhase(row: { start_date_time: string; end_date_time: string }, now = new Date()): SessionPhase {
  const time = now.getTime();
  if (new Date(row.end_date_time).getTime() <= time) return 'past';
  if (new Date(row.start_date_time).getTime() <= time) return 'now';
  return 'upcoming';
}
