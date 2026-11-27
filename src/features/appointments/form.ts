export type PriceSource = { default_remote_price?: number | string | null; default_onsite_price?: number | string | null } | null | undefined;
export type TypeSource = { default_price?: number | string | null; default_duration?: number | null } | null | undefined;

export type NewAppointmentForm = {
  title: string; appointmentTypeId: string; clientId: string; clientName: string; startDateTime: string;
  duration: number; price: number; isRemote: boolean; location: string; meetingUrl: string; notes: string;
};

export const EMPTY_APPOINTMENT_FORM: NewAppointmentForm = {
  title: '', appointmentTypeId: '', clientId: '', clientName: '', startDateTime: '', duration: 60, price: 0,
  isRemote: true, location: '', meetingUrl: '', notes: '',
};

/** A client's own remote/on-site price wins; then the service's default; then the given fallback. */
export function suggestedPrice({ isRemote, client, type, fallback = 0 }: { isRemote: boolean; client?: PriceSource; type?: TypeSource; fallback?: number }) {
  const clientPrice = isRemote ? client?.default_remote_price : client?.default_onsite_price;
  const value = Number(clientPrice ?? type?.default_price ?? fallback);
  return Number.isFinite(value) ? value : fallback;
}

/** Converts the dialog state (local `datetime-local` value) into the server action payload. */
export function toCreatePayload(form: NewAppointmentForm) {
  const start = new Date(form.startDateTime);
  if (Number.isNaN(start.getTime())) throw new Error('Invalid start date');
  const end = new Date(start.getTime() + form.duration * 60_000);
  return {
    ...form,
    appointmentTypeId: form.appointmentTypeId || undefined,
    clientId: form.clientId || undefined,
    clientName: form.clientName || undefined,
    location: form.isRemote ? undefined : form.location || undefined,
    meetingUrl: form.isRemote ? form.meetingUrl || undefined : undefined,
    notes: form.notes || undefined,
    startDateTime: start.toISOString(),
    endDateTime: end.toISOString(),
    status: 'approved' as const,
  };
}
