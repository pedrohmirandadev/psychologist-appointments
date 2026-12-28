import { CLINIC_TIMEZONE } from '../../lib/clinic-date';
import { formatClinicTime } from '../../lib/format';
import type { Locale } from '../../lib/i18n';
import { appointmentTitle } from './title';

export type Period = { start: string | Date; end: string | Date };
export type Conflict = Period & { client?: string | null; service?: string | null; title?: string | null };
export type BlockedPeriod = Period & { title: string };
const MAX_LISTED = 3;

function day(value: string | Date, locale: Locale) {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: CLINIC_TIMEZONE }).format(new Date(value));
}

function when({ start, end }: Period, locale: Locale) {
  const pt = locale === 'pt-BR';
  const [from, to] = [formatClinicTime(start, locale), formatClinicTime(end, locale)];
  const [first, last] = [day(start, locale), day(end, locale)];
  if (first !== last) return pt ? `de ${first}, ${from}, a ${last}, ${to}` : `from ${first}, ${from}, to ${last}, ${to}`;
  return pt ? `${first}, das ${from} às ${to}` : `${first}, ${from} to ${to}`;
}

/** Names who already holds the time. Administrators only: it contains client names. */
export function conflictMessage(conflicts: Conflict[], locale: Locale) {
  const pt = locale === 'pt-BR';
  if (!conflicts.length) return pt ? 'Esse horário já está reservado. Escolha outro horário.' : 'This time is already booked. Choose another time.';
  const listed = conflicts.slice(0, MAX_LISTED).map((item) => {
    const name = item.client ? appointmentTitle({ client: item.client, service: item.service }) : appointmentTitle(item) || (pt ? 'Atendimento' : 'Appointment');
    return `${name}, ${when(item, locale)}`;
  });
  const more = conflicts.length > MAX_LISTED ? (pt ? '; entre outros' : '; and others') : '';
  const single = conflicts.length === 1;
  return pt
    ? `Horário já ocupado: ${listed.join('; ')}${more}. Escolha outro horário ou edite ${single ? 'o atendimento existente' : 'os atendimentos existentes'}.`
    : `Time already booked: ${listed.join('; ')}${more}. Choose another time or edit the existing ${single ? 'appointment' : 'appointments'}.`;
}

export function blockedMessage(blocks: BlockedPeriod[], locale: Locale) {
  const pt = locale === 'pt-BR';
  if (!blocks.length) return pt ? 'Esse horário está bloqueado na agenda. Escolha outro horário.' : 'This time is blocked in the calendar. Choose another time.';
  const listed = blocks.slice(0, MAX_LISTED).map((block) => `${block.title}, ${when(block, locale)}`).join('; ');
  return pt
    ? `Horário bloqueado na agenda: ${listed}. Escolha outro horário ou altere o bloqueio em Disponibilidade.`
    : `Time blocked in the calendar: ${listed}. Choose another time or change the block in Availability.`;
}
