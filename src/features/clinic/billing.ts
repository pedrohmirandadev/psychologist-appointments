import { CLINIC_TIMEZONE } from '../../lib/clinic-date';

export type ClosingSession = { id: string; date: string; price: number; title: string | null; is_remote: boolean; modality_confirmed: boolean };
export type ClosingRow = { id: string; client_id: string; period: string; sessions: ClosingSession[]; session_count: number; total: number | string; paid_amount: number | string };

export function outstandingAmount(row: Pick<ClosingRow, 'total' | 'paid_amount'>) {
  return Number(row.total) - Number(row.paid_amount);
}

export function billingTotals(rows: Pick<ClosingRow, 'total' | 'paid_amount' | 'session_count'>[]) {
  const totals = rows.reduce((result, row) => ({ total: result.total + Number(row.total), paid: result.paid + Number(row.paid_amount), sessions: result.sessions + row.session_count }), { total: 0, paid: 0, sessions: 0 });
  return { ...totals, outstanding: totals.total - totals.paid };
}

/** Collection is suggested in the month after the sessions, on the client's billing day (1–28). */
export function suggestedDueDate(period: string, billingDay: number | null | undefined) {
  if (!billingDay) return null;
  return new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5, 7)), billingDay));
}

/** Plain-text summary the clinic can paste into a message. Nothing is sent automatically. */
export function closingSummaryText(row: ClosingRow, clientName: string, locale: 'pt-BR' | 'en-US') {
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' });
  const dates = row.sessions.map((session) => new Date(session.date).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', timeZone: CLINIC_TIMEZONE })).join(', ');
  const total = money.format(Number(row.total));
  const paid = money.format(Number(row.paid_amount));
  const balance = money.format(outstandingAmount(row));
  const month = row.period.slice(0, 7);
  return locale === 'pt-BR'
    ? `Olá, ${clientName}! Segue o fechamento de ${month}: ${row.session_count} sessões (${dates}), total ${total}. Recebido: ${paid}. Saldo: ${balance}.`
    : `Hi ${clientName}! ${month} closing: ${row.session_count} sessions (${dates}), total ${total}. Received: ${paid}. Balance: ${balance}.`;
}
