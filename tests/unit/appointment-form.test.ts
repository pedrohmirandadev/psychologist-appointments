import { describe, expect, it } from 'vitest';
import {
  EMPTY_APPOINTMENT_FORM, applyClient, applyFormat, applyService, appointmentFormError, editAppointmentForm, hasChanges, newAppointmentForm,
  suggestedPrice, toCreatePayload, toUpdatePatch, type EditableAppointment,
} from '@/features/appointments/form';
import { appointmentTitle } from '@/features/appointments/title';
import { DEFAULT_ONSITE_LOCATION } from '@/lib/clinic-location';
import { appointmentCreateSchema, appointmentUpdateSchema } from '@/lib/validators';

const types = [
  { id: 'online', name: 'Consulta online', default_duration: 60, default_price: 120, is_default: true, is_remote: true },
  { id: 'onsite', name: 'Consulta presencial', default_duration: 50, default_price: '160', is_default: false, is_remote: false },
  { id: 'onsite-a', name: 'Avaliação presencial', default_duration: 90, default_price: 300, is_default: false, is_remote: false },
  { id: 'any', name: 'Casal', default_duration: 90, default_price: 250, is_default: false, is_remote: null },
];
const client = { default_remote_price: 100, default_onsite_price: null };

describe('suggestedPrice', () => {
  it('prefers the client’s price for the format, then the service’s', () => {
    expect(suggestedPrice({ isRemote: true, client, type: types[0] })).toBe(100);
    expect(suggestedPrice({ isRemote: false, client, type: types[1] })).toBe(160);
    expect(suggestedPrice({ isRemote: true, client: { default_remote_price: 0 }, type: types[0] })).toBe(0);
  });
  it('is empty when nothing is known, never NaN', () => {
    expect(suggestedPrice({ isRemote: true })).toBeNull();
    expect(suggestedPrice({ isRemote: true, client: { default_remote_price: 'n/a' } })).toBeNull();
  });
});

describe('new appointment', () => {
  it('starts from the default service', () => {
    expect(newAppointmentForm(types)).toMatchObject({ appointmentTypeId: 'online', duration: 60, price: 120, isRemote: true, priceEdited: false });
  });
  it('fills the clinic address when the default service is on-site', () => {
    expect(newAppointmentForm([{ ...types[1], is_default: true }])).toMatchObject({ isRemote: false, price: 160, location: DEFAULT_ONSITE_LOCATION });
  });
  it('without a default service has 60 minutes and no price', () => {
    expect(newAppointmentForm([types[1]])).toEqual(EMPTY_APPOINTMENT_FORM);
    expect(EMPTY_APPOINTMENT_FORM).toMatchObject({ duration: 60, price: null });
  });
});

describe('format and service', () => {
  const form = newAppointmentForm(types);
  it('switches to a service of the chosen format, by name when none is the default', () => {
    expect(applyFormat(form, false, types, null)).toMatchObject({ appointmentTypeId: 'onsite-a', price: 300, duration: 90, isRemote: false, location: DEFAULT_ONSITE_LOCATION });
    expect(applyFormat(applyFormat(form, false, types, null), true, types, null)).toMatchObject({ appointmentTypeId: 'online', price: 120 });
  });
  it('keeps a service that accepts either format', () => {
    expect(applyFormat(applyService(form, 'any', types, null), false, types, null)).toMatchObject({ appointmentTypeId: 'any', price: 250 });
  });
  it('sets the format of a fixed service', () => {
    expect(applyService(form, 'onsite', types, null)).toMatchObject({ isRemote: false, price: 160, duration: 50 });
  });
  it('keeps a duration changed by hand when only the format changes', () => {
    expect(applyFormat({ ...form, duration: 75 }, false, types, null).duration).toBe(75);
  });
  it('replaces only empty or unconfirmed places with the clinic address', () => {
    expect(applyFormat({ ...form, location: 'Local a confirmar' }, false, types, null).location).toBe(DEFAULT_ONSITE_LOCATION);
    expect(applyFormat({ ...form, location: 'Sala 2' }, false, types, null).location).toBe('Sala 2');
  });
});

describe('price precedence', () => {
  const form = newAppointmentForm(types);
  it('uses the client’s price and returns to the service’s when the client is cleared', () => {
    const chosen = applyClient(form, { id: 'c1', name: 'Ana' }, client, types);
    expect(chosen.price).toBe(100);
    expect(applyClient(chosen, { id: '', name: 'An' }, null, types).price).toBe(120);
  });
  it('keeps a price typed by hand until another service is chosen', () => {
    const typed = { ...form, price: 90, priceEdited: true };
    expect(applyClient(typed, { id: 'c1', name: 'Ana' }, client, types).price).toBe(90);
    expect(applyFormat(typed, false, types, client).price).toBe(90);
    expect(applyService(typed, 'any', types, null).price).toBe(250);
  });
});

describe('toCreatePayload', () => {
  const base = { ...EMPTY_APPOINTMENT_FORM, clientName: 'Ana Souza', startDateTime: '2026-12-02T13:00', duration: 50, price: 240 };
  it('sends clinic-time instants, a null title and the approved status', () => {
    const payload = toCreatePayload({ ...base, title: '  ' });
    expect(payload).toMatchObject({ title: null, startDateTime: '2026-12-02T16:00:00.000Z', endDateTime: '2026-12-02T16:50:00.000Z', status: 'approved', price: 240 });
    expect(payload.clientId).toBeUndefined();
    expect(appointmentCreateSchema.safeParse(payload).success).toBe(true);
  });
  it('keeps only the field that matches the format', () => {
    const both = { ...base, location: 'Sala 2', meetingUrl: 'https://meet.test/x' };
    expect(toCreatePayload({ ...both, isRemote: true })).toMatchObject({ location: undefined, meetingUrl: 'https://meet.test/x' });
    expect(toCreatePayload({ ...both, isRemote: false })).toMatchObject({ location: 'Sala 2', meetingUrl: undefined });
  });
  it('rejects a missing start and asks for an empty price, but accepts zero', () => {
    expect(() => toCreatePayload({ ...base, startDateTime: '' })).toThrow();
    expect(appointmentFormError({ ...base, startDateTime: '' }, 'pt-BR')).toMatch(/data/);
    expect(appointmentFormError({ ...base, price: null }, 'pt-BR')).toMatch(/valor/);
    expect(appointmentFormError({ ...base, price: 0 }, 'pt-BR')).toBe('');
  });
});

describe('editing', () => {
  const id = 'c958aa9a-ae67-4ae5-b331-6bc9c678ba9a';
  const otherId = '8b0f2f5c-3a55-4d0e-9d6b-0a4f0a1f7c11';
  const imported: EditableAppointment = {
    id, rawTitle: 'Sessão · Ana', clientId: 'c1', person: 'Ana', appointmentTypeId: null, start: new Date('2026-12-02T16:00:00Z'), end: new Date('2026-12-02T17:00:00Z'),
    priceValue: 0, priceConfirmed: false, isRemote: true, modalityConfirmed: false, location: null, meetingUrl: null, notes: `Importado de AGENDA!B2\n${'x'.repeat(2100)}`,
  };
  const confirmed: EditableAppointment = { ...imported, rawTitle: null, appointmentTypeId: 'online', priceValue: 120, priceConfirmed: true, modalityConfirmed: true, notes: null };

  it('opens with the stored values and sends nothing when nothing changed', () => {
    const form = editAppointmentForm(imported, types, client);
    expect(form).toMatchObject({ price: null, startDateTime: '2026-12-02T13:00', duration: 60, appointmentTypeId: '', modalityConfirmed: false, notes: imported.notes });
    expect(hasChanges(toUpdatePatch(imported, form))).toBe(false);
  });
  it('changing only the title leaves price, format, times and notes out', () => {
    const form = { ...editAppointmentForm(imported, types, client), title: '' };
    expect(appointmentFormError(form, 'pt-BR', imported)).toBe('');
    expect(toUpdatePatch(imported, form)).toEqual({ id, title: null });
  });
  it('never fills an unconfirmed price from the client or format', () => {
    const form = applyFormat(applyClient(editAppointmentForm(imported, types, null), { id: otherId, name: 'Bia' }, client, types, imported), true, types, client);
    expect(form.price).toBeNull();
    expect(toUpdatePatch(imported, form)).toEqual({ id, title: null, clientId: otherId, isRemote: true });
  });
  it('confirms a price typed in, including an explicit zero', () => {
    expect(toUpdatePatch(imported, { ...editAppointmentForm(imported, types, null), price: 0, priceEdited: true })).toEqual({ id, price: 0 });
  });
  it('refuses to empty a confirmed price', () => {
    expect(appointmentFormError({ ...editAppointmentForm(confirmed, types, null), price: null }, 'pt-BR', confirmed)).toMatch(/valor/);
  });
  it('follows the service price on a format change only if the stored price was the suggested one', () => {
    expect(applyFormat(editAppointmentForm(confirmed, types, null), false, types, null)).toMatchObject({ appointmentTypeId: 'onsite-a', price: 300 });
    const agreed = { ...confirmed, priceValue: 80 };
    expect(applyFormat(editAppointmentForm(agreed, types, null), false, types, null).price).toBe(80);
  });
  it('requires an existing client', () => {
    expect(appointmentFormError({ ...editAppointmentForm(confirmed, types, null), clientId: '', clientName: 'Nova Pessoa' }, 'pt-BR', confirmed)).toMatch(/cliente/);
  });
  it('clears notes and swaps link for place with nulls the server accepts', () => {
    const stored = { ...confirmed, notes: 'Trazer exame', meetingUrl: 'https://meet.test/x' };
    const form = { ...applyFormat(editAppointmentForm(stored, types, null), false, types, null), notes: '' };
    const patch = toUpdatePatch(stored, form);
    expect(patch).toMatchObject({ notes: null, isRemote: false, meetingUrl: null, location: DEFAULT_ONSITE_LOCATION });
    expect(appointmentUpdateSchema.safeParse(patch).success).toBe(true);
  });
  it('saves the clinic address in place of "Local a confirmar"', () => {
    const stored = { ...imported, isRemote: false, modalityConfirmed: true, location: 'Local a confirmar' };
    expect(toUpdatePatch(stored, editAppointmentForm(stored, types, null))).toEqual({ id, location: DEFAULT_ONSITE_LOCATION });
  });
  it('sends start and duration together', () => {
    expect(toUpdatePatch(confirmed, { ...editAppointmentForm(confirmed, types, null), duration: 45 })).toEqual({ id, startDateTime: '2026-12-02T16:00:00.000Z', duration: 45 });
  });
});

describe('appointmentTitle', () => {
  it('falls back to "client - service", or only the client', () => {
    expect(appointmentTitle({ title: ' Retorno ', client: 'Ana', service: 'Consulta' })).toBe('Retorno');
    expect(appointmentTitle({ title: '  ', client: 'Ana', service: 'Consulta online' })).toBe('Ana - Consulta online');
    expect(appointmentTitle({ title: null, client: 'Ana' })).toBe('Ana');
  });
});
