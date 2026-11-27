import { describe, expect, it } from 'vitest';
import { clientTotals, closingTotals, earnedAppointments, monthlyRevenue, sumPrices } from '@/features/reports/aggregate';

const appointment = (id: string, client: string, start: string, price: number, status = 'completed', price_confirmed = true) => ({ id, client_id: client, start_date_time: start, price, status, price_confirmed });

const rows = [
  appointment('a', 'ana', '2026-10-05T13:00:00Z', 200),
  appointment('b', 'ana', '2026-11-02T13:00:00Z', 200, 'approved'),
  appointment('c', 'bruno', '2026-11-03T13:00:00Z', 320),
  appointment('d', 'bruno', '2026-11-04T13:00:00Z', 320, 'cancelled'),
  appointment('e', 'carla', '2026-11-05T13:00:00Z', 250, 'completed', false),
  appointment('f', 'carla', '2026-12-01T02:00:00Z', 100), // 23:00 on Nov 30 in São Paulo
];

describe('report aggregation', () => {
  it('keeps only approved/completed sessions with confirmed prices', () => {
    expect(earnedAppointments(rows).map((row) => row.id)).toEqual(['a', 'b', 'c', 'f']);
    expect(sumPrices(earnedAppointments(rows))).toBe(820);
  });

  it('groups revenue by clinic month in chronological order', () => {
    expect(monthlyRevenue(earnedAppointments(rows))).toEqual([
      { month: '2026-10', revenue: 200 },
      { month: '2026-11', revenue: 620 },
    ]);
  });

  it('sums closings into totals, receipts and balance', () => {
    expect(closingTotals([{ client_id: 'ana', total: '400', paid_amount: '150' }, { client_id: 'bruno', total: 320, paid_amount: 320 }]))
      .toEqual({ total: 720, received: 470, outstanding: 250 });
    expect(closingTotals([])).toEqual({ total: 0, received: 0, outstanding: 0 });
  });

  it('summarizes per client and sorts by outstanding balance', () => {
    const totals = clientTotals(earnedAppointments(rows), [{ client_id: 'bruno', total: 320, paid_amount: 0 }, { client_id: 'ana', total: 400, paid_amount: 400 }]);
    expect(totals.map(([id]) => id)).toEqual(['bruno', 'ana', 'carla']);
    expect(Object.fromEntries(totals)).toMatchObject({
      bruno: { sessions: 1, expected: 320, received: 0, due: 320 },
      ana: { sessions: 2, expected: 400, received: 400, due: 0 },
      carla: { sessions: 1, expected: 100, received: 0, due: 0 },
    });
  });
});
