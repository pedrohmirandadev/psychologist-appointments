import { test } from 'vitest';
import assert from 'node:assert/strict';
import { clinicDate, weekBirthdays } from '../../src/lib/clinic-date.ts';
import { birthdaySchema, onsiteSchema, receiptSchema } from '../../src/features/clinic/validation.ts';
import { clientSchema } from '../../src/features/clients/validation.ts';
import { readAll } from '../../src/lib/read-all.ts';

test('clinic dates do not drift across the São Paulo midnight boundary', () => {
  assert.equal(clinicDate(new Date('2026-10-13T01:00:00Z')), '2026-10-12');
});
test('birthday week includes Monday to Sunday and crosses years', () => {
  const people = [{ name: 'December', month: 12, day: 31 }, { name: 'January', month: 1, day: 1 }, { name: 'Outside', month: 1, day: 5 }];
  const result = weekBirthdays(people, '2026-12-31');
  assert.deepEqual(result.map((row) => row.date), ['2026-12-31', '2027-01-01']);
  assert.equal(result[0].isToday, true);
  assert.equal(weekBirthdays([{ name: 'Sunday', month: 10, day: 18 }], '2026-10-12').length, 1);
});
test('birthday day/month validation preserves unknown birth years', () => {
  assert.equal(birthdaySchema.safeParse({ name: 'Reminder', day: 29, month: 2 }).success, true);
  assert.equal(birthdaySchema.safeParse({ name: 'Reminder', day: 31, month: 2 }).success, false);
  assert.equal(clientSchema.safeParse({ fullName: 'Client', birthdayMonth: 2 }).success, false);
  assert.equal(clientSchema.safeParse({ fullName: 'Client', birthdayDay: 29, birthdayMonth: 2, preferredOnsiteWeekdays: [2, 5] }).success, true);
  assert.equal(clientSchema.safeParse({ fullName: 'Client', preferredOnsiteWeekdays: [7] }).success, false);
});
test('on-site times and payment dates must be consistent', () => {
  assert.equal(onsiteSchema.safeParse({ date: '2026-10-12', startTime: '18:00', endTime: '08:00', location: 'Clinic' }).success, false);
  assert.equal(onsiteSchema.safeParse({ date: '2026-02-31', startTime: '08:00', endTime: '18:00', location: 'Clinic' }).success, false);
  assert.equal(receiptSchema.safeParse({ id: '11111111-1111-4111-8111-111111111111', paidAmount: 100, paidAt: '', bank: '', invoiceNumber: '', notes: '' }).success, false);
});
test('paginated database reads return all records and surface errors', async () => {
  const data = Array.from({ length: 1390 }, (_, id) => ({ id }));
  const query = { range: async (from, to) => ({ data: data.slice(from, to + 1), error: null }) };
  assert.equal((await readAll(query)).length, 1390);
  await assert.rejects(() => readAll({ range: async () => ({ data: null, error: { message: 'unavailable' } }) }), /unavailable/);
});
