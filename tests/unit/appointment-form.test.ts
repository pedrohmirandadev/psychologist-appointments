import { describe, expect, it } from 'vitest';
import { EMPTY_APPOINTMENT_FORM, suggestedPrice, toCreatePayload } from '@/features/appointments/form';
import { appointmentCreateSchema } from '@/lib/validators';

describe('suggestedPrice', () => {
  const client = { default_remote_price: 200, default_onsite_price: '240' };
  const type = { default_price: 220 };

  it('prefers the client’s price for the chosen format', () => {
    expect(suggestedPrice({ isRemote: true, client, type })).toBe(200);
    expect(suggestedPrice({ isRemote: false, client, type })).toBe(240);
  });

  it('falls back to the service price, then the fallback', () => {
    expect(suggestedPrice({ isRemote: true, client: { default_remote_price: null }, type })).toBe(220);
    expect(suggestedPrice({ isRemote: true, client: null, type: null, fallback: 150 })).toBe(150);
    expect(suggestedPrice({ isRemote: true })).toBe(0);
  });

  it('never returns NaN', () => {
    expect(suggestedPrice({ isRemote: true, client: { default_remote_price: 'n/a' }, fallback: 90 })).toBe(90);
  });
});

describe('toCreatePayload', () => {
  const base = { ...EMPTY_APPOINTMENT_FORM, title: 'Sessão', clientName: 'Ana Souza', startDateTime: '2026-12-02T13:00', duration: 50, price: 240 };

  it('computes the end from the duration and marks the appointment approved', () => {
    const payload = toCreatePayload(base);
    expect(new Date(payload.endDateTime).getTime() - new Date(payload.startDateTime).getTime()).toBe(50 * 60_000);
    expect(payload.status).toBe('approved');
    expect(payload.clientId).toBeUndefined();
  });

  it('keeps only the field that matches the format', () => {
    const remote = toCreatePayload({ ...base, isRemote: true, location: 'Sala 2', meetingUrl: 'https://meet.test/x' });
    expect(remote.location).toBeUndefined();
    expect(remote.meetingUrl).toBe('https://meet.test/x');
    const onsite = toCreatePayload({ ...base, isRemote: false, location: 'Sala 2', meetingUrl: 'https://meet.test/x' });
    expect(onsite.location).toBe('Sala 2');
    expect(onsite.meetingUrl).toBeUndefined();
  });

  it('produces a payload the server schema accepts', () => {
    expect(appointmentCreateSchema.safeParse(toCreatePayload(base)).success).toBe(true);
  });

  it('rejects a missing start time instead of sending an invalid date', () => {
    expect(() => toCreatePayload({ ...base, startDateTime: '' })).toThrow();
  });
});
