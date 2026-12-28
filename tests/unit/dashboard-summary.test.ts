import { describe, expect, it } from 'vitest';
import { activeAppointments, appointmentsOn, clientOnlyBirthdays, confirmedRevenue, mergeBirthdays, nextAppointment, pendingCount, sessionPhase } from '@/features/dashboard/summary';

const row = (id: string, start: string, end: string, status = 'approved', price = 200, price_confirmed = true) => ({
  id, title: id, start_date_time: start, end_date_time: end, status, price, price_confirmed,
  is_remote: true, modality_confirmed: true, location: null, client_id: 'c1',
});

const rows = [
  row('morning', '2026-11-27T11:30:00Z', '2026-11-27T12:20:00Z', 'completed'),
  row('cancelled', '2026-11-27T13:00:00Z', '2026-11-27T14:00:00Z', 'cancelled'),
  row('afternoon', '2026-11-27T17:00:00Z', '2026-11-27T17:50:00Z'),
  row('late', '2026-11-28T01:00:00Z', '2026-11-28T01:50:00Z', 'pending'), // 22:00 on the 27th in São Paulo
  row('tomorrow', '2026-11-28T12:00:00Z', '2026-11-28T12:50:00Z', 'approved', 300, false),
];

describe('dashboard summary', () => {
  it('lists today’s active sessions in the clinic time zone, in order', () => {
    expect(appointmentsOn(rows, '2026-11-27').map((r) => r.id)).toEqual(['morning', 'afternoon', 'late']);
  });

  it('finds the next session that has not ended', () => {
    expect(nextAppointment(rows, new Date('2026-11-27T15:00:00Z'))?.id).toBe('afternoon');
    expect(nextAppointment(rows, new Date('2026-11-27T17:10:00Z'))?.id).toBe('afternoon');
    expect(nextAppointment(rows, new Date('2026-11-30T00:00:00Z'))).toBeNull();
  });

  it('counts only confirmed prices of approved/completed sessions as revenue', () => {
    expect(confirmedRevenue(rows)).toBe(400);
  });

  it('counts active and pending sessions', () => {
    expect(activeAppointments(rows)).toHaveLength(4);
    expect(pendingCount(rows)).toBe(1);
  });

  it('classifies a session as past, now or upcoming', () => {
    const session = row('s', '2026-11-27T17:00:00Z', '2026-11-27T17:50:00Z');
    expect(sessionPhase(session, new Date('2026-11-27T16:59:00Z'))).toBe('upcoming');
    expect(sessionPhase(session, new Date('2026-11-27T17:00:00Z'))).toBe('now');
    expect(sessionPhase(session, new Date('2026-11-27T17:50:00Z'))).toBe('past');
  });

  it('merges client birthdays with reminders without duplicates', () => {
    const merged = mergeBirthdays(
      [{ id: 'r1', name: 'Ana Souza', month: 3, day: 14 }],
      [
        { id: 'c1', full_name: 'ana souza', birth_date: '1990-03-14', birthday_month: null, birthday_day: null },
        { id: 'c2', full_name: 'Bruno Lima', birth_date: null, birthday_month: 7, birthday_day: 2 },
        { id: 'c3', full_name: 'No Birthday', birth_date: null, birthday_month: null, birthday_day: null },
      ],
    );
    expect(merged.map((person) => person.id)).toEqual(['r1', 'c2']);
    expect(merged[1]).toMatchObject({ month: 7, day: 2 });
  });

  it('returns only client birthdays a reminder does not cover, ignoring accents, case and spacing', () => {
    const client = (id: string, full_name: string, birth_date: string) => ({ id, full_name, birth_date, birthday_month: 1, birthday_day: 1 });
    const rows = clientOnlyBirthdays(
      [{ id: 'r1', name: 'Joao  da Conceicao ', month: 3, day: 14 }],
      [
        client('c1', 'João da Conceição', '1990-03-14'),
        client('c2', 'João da Conceição', '1990-03-15'),
        client('c3', 'Ana Lúcia', '1985-12-01'),
      ],
    );
    expect(rows).toEqual([
      { id: 'c2', name: 'João da Conceição', month: 3, day: 15 },
      { id: 'c3', name: 'Ana Lúcia', month: 12, day: 1 },
    ]);
  });
});
