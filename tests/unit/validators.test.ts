import { describe, expect, it } from 'vitest';
import { appointmentRequestSchema, appointmentScheduleSchema, appointmentTypeSchema, availabilityRuleSchema, blockedSlotSchema, userCreateSchema } from '@/lib/validators';

describe('appointmentTypeSchema', () => {
  it('applies defaults and validates the color', () => {
    expect(appointmentTypeSchema.parse({ name: 'Psicoterapia' })).toMatchObject({ defaultDuration: 60, defaultPrice: 0, color: '#7c3aed' });
    expect(appointmentTypeSchema.safeParse({ name: 'Psicoterapia', color: 'teal' }).success).toBe(false);
    expect(appointmentTypeSchema.safeParse({ name: 'P' }).success).toBe(false);
    expect(appointmentTypeSchema.safeParse({ name: 'Psicoterapia', defaultPrice: -1 }).success).toBe(false);
  });
});

describe('availabilityRuleSchema', () => {
  it('accepts a valid shift and rejects an end before the start', () => {
    expect(availabilityRuleSchema.safeParse({ weekday: 1, startTime: '08:00', endTime: '12:00' }).success).toBe(true);
    const inverted = availabilityRuleSchema.safeParse({ weekday: 1, startTime: '18:00', endTime: '08:00' });
    expect(inverted.success).toBe(false);
    expect(inverted.error?.issues[0].path).toEqual(['endTime']);
    expect(availabilityRuleSchema.safeParse({ weekday: 7, startTime: '08:00', endTime: '12:00' }).success).toBe(false);
  });
});

describe('blockedSlotSchema', () => {
  it('requires the end to be after the start', () => {
    const base = { title: 'Férias', startAt: '2026-12-20T00:00', endAt: '2026-12-31T23:59' };
    expect(blockedSlotSchema.safeParse(base).success).toBe(true);
    expect(blockedSlotSchema.safeParse({ ...base, endAt: base.startAt }).success).toBe(false);
  });
});

describe('appointmentScheduleSchema', () => {
  it('limits drag-and-drop durations to 15–480 minutes', () => {
    const base = { id: 'c958aa9a-ae67-4ae5-b331-6bc9c678ba9a', startDateTime: '2026-12-02T16:00:00.000Z' };
    expect(appointmentScheduleSchema.safeParse({ ...base, duration: 50 }).success).toBe(true);
    expect(appointmentScheduleSchema.safeParse({ ...base, duration: 10 }).success).toBe(false);
    expect(appointmentScheduleSchema.safeParse({ ...base, duration: 600 }).success).toBe(false);
    expect(appointmentScheduleSchema.safeParse({ ...base, id: 'not-a-uuid', duration: 50 }).success).toBe(false);
  });
});

describe('appointmentRequestSchema', () => {
  it('allows an empty meeting link but rejects malformed ones', () => {
    const base = { appointmentTypeId: 'type', title: 'Primeira consulta', preferredStart: '2026-12-02T13:00' };
    expect(appointmentRequestSchema.safeParse({ ...base, meetingUrl: '' }).success).toBe(true);
    expect(appointmentRequestSchema.safeParse({ ...base, meetingUrl: 'not a url' }).success).toBe(false);
    expect(appointmentRequestSchema.parse(base).isRemote).toBe(true);
  });
});

describe('userCreateSchema', () => {
  it('requires a valid email, a 6+ character password and defaults to the client role', () => {
    const user = { email: 'pessoa@exemplo.test', password: 'segura1', fullName: 'Pessoa Teste' };
    expect(userCreateSchema.parse(user).role).toBe('client');
    expect(userCreateSchema.safeParse({ ...user, password: '123' }).success).toBe(false);
    expect(userCreateSchema.safeParse({ ...user, email: 'pessoa' }).success).toBe(false);
    expect(userCreateSchema.safeParse({ ...user, role: 'owner' }).success).toBe(false);
  });
});
