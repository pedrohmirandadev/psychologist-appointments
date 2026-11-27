import type { Locale } from './i18n';

export const APPOINTMENT_STATUSES = ['pending', 'approved', 'rejected', 'completed', 'cancelled'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

const LABELS: Record<AppointmentStatus, Record<Locale, string>> = {
  pending: { 'pt-BR': 'Pendente', 'en-US': 'Pending' },
  approved: { 'pt-BR': 'Aprovado', 'en-US': 'Approved' },
  rejected: { 'pt-BR': 'Recusado', 'en-US': 'Rejected' },
  completed: { 'pt-BR': 'Concluído', 'en-US': 'Completed' },
  cancelled: { 'pt-BR': 'Cancelado', 'en-US': 'Cancelled' },
};

export function isAppointmentStatus(value: unknown): value is AppointmentStatus {
  return typeof value === 'string' && (APPOINTMENT_STATUSES as readonly string[]).includes(value);
}

/** Localized status label; unknown values are shown as-is rather than hidden. */
export function statusLabel(status: string, locale: Locale) {
  return isAppointmentStatus(status) ? LABELS[status][locale] : status;
}

/** CSS tone class defined in globals.css. Unknown values fall back to the pending tone. */
export function statusTone(status: string) {
  return `status-${isAppointmentStatus(status) ? status : 'pending'}`;
}

/** Cancelled and rejected sessions are no longer part of the schedule. */
export function isActiveStatus(status: string) {
  return status !== 'cancelled' && status !== 'rejected';
}

/** Approved and completed sessions count toward confirmed revenue. */
export function isConfirmedStatus(status: string) {
  return status === 'approved' || status === 'completed';
}
