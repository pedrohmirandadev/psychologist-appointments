import { clinicDate } from '../../lib/clinic-date';
import { isConfirmedStatus } from '../../lib/status';

export type ReportAppointment = { id: string; client_id: string; price: number | string; status: string; start_date_time: string; price_confirmed: boolean };
export type ReportClosing = { client_id: string; total: number | string; paid_amount: number | string };
export type ClientTotals = { sessions: number; expected: number; received: number; due: number };

/** Sessions that count as earned: approved or completed, with a confirmed price. */
export function earnedAppointments<T extends ReportAppointment>(rows: T[]) {
  return rows.filter((row) => row.price_confirmed && isConfirmedStatus(row.status));
}

export function sumPrices(rows: { price: number | string }[]) {
  return rows.reduce((sum, row) => sum + Number(row.price), 0);
}

export function closingTotals(closings: ReportClosing[]) {
  return closings.reduce((totals, row) => ({
    total: totals.total + Number(row.total),
    received: totals.received + Number(row.paid_amount),
    outstanding: totals.outstanding + Number(row.total) - Number(row.paid_amount),
  }), { total: 0, received: 0, outstanding: 0 });
}

/** Revenue per clinic month (YYYY-MM), sorted chronologically. */
export function monthlyRevenue(rows: ReportAppointment[]) {
  const monthly = new Map<string, number>();
  for (const row of rows) {
    const key = clinicDate(new Date(row.start_date_time)).slice(0, 7);
    monthly.set(key, (monthly.get(key) ?? 0) + Number(row.price));
  }
  return [...monthly.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, revenue]) => ({ month, revenue }));
}

/** Per-client sessions and amounts, sorted by the largest outstanding balance first. */
export function clientTotals(earned: ReportAppointment[], closings: ReportClosing[]) {
  const totals = new Map<string, ClientTotals>();
  const entry = (id: string) => {
    if (!totals.has(id)) totals.set(id, { sessions: 0, expected: 0, received: 0, due: 0 });
    return totals.get(id)!;
  };
  for (const row of earned) { const client = entry(row.client_id); client.sessions += 1; client.expected += Number(row.price); }
  for (const row of closings) { const client = entry(row.client_id); client.received += Number(row.paid_amount); client.due += Number(row.total) - Number(row.paid_amount); }
  return [...totals.entries()].sort((a, b) => b[1].due - a[1].due || b[1].expected - a[1].expected);
}
