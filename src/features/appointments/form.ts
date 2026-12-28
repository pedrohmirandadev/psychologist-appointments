import { format } from 'date-fns';
import { normalizeText } from '../clients/search';
import { DEFAULT_ONSITE_LOCATION } from '../../lib/clinic-location';
import type { Locale } from '../../lib/i18n';

type Price = number | string | null | undefined;
export type PriceSource = { default_remote_price?: Price; default_onsite_price?: Price } | null | undefined;
export type TypeSource = { default_price?: Price; default_duration?: number | null } | null | undefined;
export type AppointmentTypeOption = {
  id: string; name: string; default_duration?: number | null; default_price?: Price;
  is_default?: boolean | null;
  /** true = online, false = on-site, null = either */
  is_remote?: boolean | null;
};

export type AppointmentForm = {
  title: string; appointmentTypeId: string; clientId: string; clientName: string; startDateTime: string;
  duration: number;
  /** null = not informed. */
  price: number | null;
  /** The price was agreed by hand, so suggestions no longer replace it. */
  priceEdited: boolean;
  isRemote: boolean;
  /** Imported appointments may not have a confirmed format yet. */
  modalityConfirmed: boolean;
  location: string; meetingUrl: string; notes: string;
};

/** Stored appointment, as the edit form needs it. */
export type EditableAppointment = {
  id: string; rawTitle: string | null; clientId: string; person: string; appointmentTypeId: string | null;
  start: Date; end: Date; priceValue: number; priceConfirmed: boolean; isRemote: boolean; modalityConfirmed: boolean;
  location?: string | null; meetingUrl?: string | null; notes?: string | null;
};

export const EMPTY_APPOINTMENT_FORM: AppointmentForm = {
  title: '', appointmentTypeId: '', clientId: '', clientName: '', startDateTime: '', duration: 60, price: null, priceEdited: false,
  isRemote: true, modalityConfirmed: true, location: '', meetingUrl: '', notes: '',
};

/** A client's own remote/on-site price wins; then the service's default. null when neither is known. */
export function suggestedPrice({ isRemote, client, type }: { isRemote: boolean; client?: PriceSource; type?: TypeSource }): number | null {
  for (const value of [isRemote ? client?.default_remote_price : client?.default_onsite_price, type?.default_price]) {
    if (value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))) return Number(value);
  }
  return null;
}

const findType = (types: AppointmentTypeOption[], id: string) => types.find((item) => item.id === id);
const withSuggestedPrice = (form: AppointmentForm, types: AppointmentTypeOption[], client: PriceSource): AppointmentForm => (
  form.priceEdited ? form : { ...form, price: suggestedPrice({ isRemote: form.isRemote, client, type: findType(types, form.appointmentTypeId) }) }
);

/** On-site appointments start with the clinic address unless a place was already given. */
export function onsiteLocation(location: string | null | undefined) {
  const current = location?.trim() ?? '';
  return !current || normalizeText(current) === 'local a confirmar' ? DEFAULT_ONSITE_LOCATION : location!;
}
const withFormat = (form: AppointmentForm, isRemote: boolean): AppointmentForm => ({
  ...form, isRemote, modalityConfirmed: true, location: isRemote ? form.location : onsiteLocation(form.location),
});

/** The service to use when the chosen one only exists in the other format: the default, else the first by name. */
export function serviceForFormat<T extends AppointmentTypeOption>(types: T[], id: string, isRemote: boolean): T | undefined {
  const current = types.find((item) => item.id === id);
  if (!current || typeof current.is_remote !== 'boolean' || current.is_remote === isRemote) return current;
  return types.filter((item) => item.is_remote === isRemote)
    .sort((a, b) => Number(Boolean(b.is_default)) - Number(Boolean(a.is_default)) || a.name.localeCompare(b.name, 'pt-BR'))[0] ?? current;
}

/** An explicit service choice brings its duration, format and price. */
export function applyService(form: AppointmentForm, id: string, types: AppointmentTypeOption[], client: PriceSource): AppointmentForm {
  const type = findType(types, id);
  if (!type) return withSuggestedPrice({ ...form, appointmentTypeId: '', duration: 60 }, types, client);
  const next = { ...form, appointmentTypeId: id, duration: type.default_duration ?? 60, priceEdited: false };
  return withSuggestedPrice(typeof type.is_remote === 'boolean' ? withFormat(next, type.is_remote) : next, types, client);
}

export function applyFormat(form: AppointmentForm, isRemote: boolean, types: AppointmentTypeOption[], client: PriceSource): AppointmentForm {
  const current = findType(types, form.appointmentTypeId);
  const type = serviceForFormat(types, form.appointmentTypeId, isRemote);
  const keepsDuration = !type || type === current || form.duration !== (current?.default_duration ?? 60);
  return withSuggestedPrice({
    ...withFormat(form, isRemote), appointmentTypeId: type?.id ?? form.appointmentTypeId,
    duration: keepsDuration ? form.duration : type.default_duration ?? 60,
  }, types, client);
}

export function applyClient(form: AppointmentForm, value: { id: string; name: string }, client: PriceSource, types: AppointmentTypeOption[], original?: EditableAppointment): AppointmentForm {
  // Imported titles carry the old client's name ("Sessão · Ana"); drop them when the client changes.
  const staleTitle = original && value.id && value.id !== original.clientId && normalizeText(form.title.trim()) === normalizeText(`Sessão · ${original.person}`);
  return withSuggestedPrice({ ...form, clientId: value.id, clientName: value.name, title: staleTitle ? '' : form.title }, types, client);
}

/** `start` is the clicked "yyyy-MM-ddTHH:mm"; a day without a time stays empty, since the time must be chosen. */
export function newAppointmentForm(types: AppointmentTypeOption[], start = ''): AppointmentForm {
  const standard = types.find((item) => item.is_default);
  const form = standard ? applyService(EMPTY_APPOINTMENT_FORM, standard.id, types, null) : EMPTY_APPOINTMENT_FORM;
  return start.length > 10 ? { ...form, startDateTime: start } : form;
}

/** Exactly what is stored; the baseline that edits are compared with. */
function storedForm(appointment: EditableAppointment): AppointmentForm {
  return {
    title: appointment.rawTitle ?? '', appointmentTypeId: appointment.appointmentTypeId ?? '', clientId: appointment.clientId, clientName: appointment.person,
    startDateTime: format(appointment.start, "yyyy-MM-dd'T'HH:mm"), duration: Math.round((appointment.end.getTime() - appointment.start.getTime()) / 60_000),
    price: appointment.priceConfirmed ? appointment.priceValue : null, priceEdited: true,
    isRemote: appointment.isRemote, modalityConfirmed: appointment.modalityConfirmed,
    location: appointment.location ?? '', meetingUrl: appointment.meetingUrl ?? '', notes: appointment.notes ?? '',
  };
}

export function editAppointmentForm(appointment: EditableAppointment, types: AppointmentTypeOption[], client: PriceSource): AppointmentForm {
  const form = storedForm(appointment);
  return {
    ...form,
    // A confirmed price that still equals the suggestion follows format/client changes; any other price stays.
    // An unconfirmed price is never filled in unless the person picks a service or types it.
    priceEdited: form.price === null || form.price !== suggestedPrice({ isRemote: form.isRemote, client, type: findType(types, form.appointmentTypeId) }),
    location: form.modalityConfirmed && !form.isRemote ? onsiteLocation(form.location) : form.location,
  };
}

/** Message for the first problem that blocks saving, or ''. */
export function appointmentFormError(form: AppointmentForm, locale: Locale, original?: EditableAppointment) {
  const pt = locale === 'pt-BR';
  if (original && !form.clientId) return pt ? 'Selecione um cliente cadastrado na lista.' : 'Choose an existing client from the list.';
  if (!form.clientId && form.clientName.trim().length < 2) return pt ? 'Informe o cliente.' : 'Enter the client.';
  if (Number.isNaN(new Date(form.startDateTime).getTime())) return pt ? 'Informe a data e a hora.' : 'Enter the date and time.';
  if (!Number.isInteger(form.duration) || form.duration < 15 || form.duration > 480) return pt ? 'A duração deve ficar entre 15 e 480 minutos.' : 'Duration must be between 15 and 480 minutes.';
  if (form.price === null && (!original || original.priceConfirmed)) return pt ? 'Informe o valor. Use 0 se não houver cobrança.' : 'Enter the price. Use 0 if there is no charge.';
  if (form.modalityConfirmed && !form.isRemote && !form.location.trim()) return pt ? 'Informe o local do atendimento.' : 'Enter the location.';
  return '';
}

/** Converts the dialog state (local "yyyy-MM-ddTHH:mm" value) into the server action payload. */
export function toCreatePayload(form: AppointmentForm) {
  const start = new Date(form.startDateTime);
  if (Number.isNaN(start.getTime())) throw new Error('Invalid start date');
  return {
    title: form.title.trim() || null,
    appointmentTypeId: form.appointmentTypeId || undefined,
    clientId: form.clientId || undefined,
    clientName: form.clientName || undefined,
    startDateTime: start.toISOString(),
    endDateTime: new Date(start.getTime() + form.duration * 60_000).toISOString(),
    duration: form.duration,
    price: form.price,
    isRemote: form.isRemote,
    location: form.isRemote ? undefined : form.location || undefined,
    meetingUrl: form.isRemote ? form.meetingUrl || undefined : undefined,
    notes: form.notes || undefined,
    status: 'approved' as const,
  };
}

export type AppointmentPatch = {
  id: string; title?: string | null; clientId?: string; appointmentTypeId?: string | null; startDateTime?: string; duration?: number;
  price?: number; isRemote?: boolean; location?: string | null; meetingUrl?: string | null; notes?: string | null;
};

/**
 * Only what changed. Untouched prices and formats stay unconfirmed, and untouched times don't
 * run the blocked-period check again.
 */
export function toUpdatePatch(appointment: EditableAppointment, form: AppointmentForm): AppointmentPatch {
  const stored = storedForm(appointment);
  const patch: AppointmentPatch = { id: appointment.id };
  if (form.title.trim() !== stored.title.trim()) patch.title = form.title.trim() || null;
  if (form.clientId !== stored.clientId) patch.clientId = form.clientId;
  if (form.appointmentTypeId !== stored.appointmentTypeId) patch.appointmentTypeId = form.appointmentTypeId || null;
  if (form.startDateTime !== stored.startDateTime || form.duration !== stored.duration) {
    patch.startDateTime = (form.startDateTime === stored.startDateTime ? appointment.start : new Date(form.startDateTime)).toISOString();
    patch.duration = form.duration;
  }
  if (form.price !== null && form.price !== stored.price) patch.price = form.price;
  if (form.modalityConfirmed) {
    if (!stored.modalityConfirmed || form.isRemote !== stored.isRemote) patch.isRemote = form.isRemote;
    const location = form.isRemote ? '' : form.location.trim();
    const meetingUrl = form.isRemote ? form.meetingUrl.trim() : '';
    if (('isRemote' in patch || !form.isRemote) && location !== stored.location) patch.location = location || null;
    if (('isRemote' in patch || form.isRemote) && meetingUrl !== stored.meetingUrl) patch.meetingUrl = meetingUrl || null;
  }
  if (form.notes !== stored.notes) patch.notes = form.notes || null;
  return patch;
}

export const hasChanges = (patch: AppointmentPatch) => Object.keys(patch).length > 1;
