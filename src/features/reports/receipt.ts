import { clinicDate } from '../../lib/clinic-date';
import { earnedAppointments, sumPrices, type ReportAppointment } from './aggregate';

export type ReceiptAppointment = ReportAppointment & { duration: number | null; appointment_type_id: string | null; is_remote: boolean; modality_confirmed: boolean };
export type ReceiptClosing = { id: string; period: string; sessions: { id: string; price: number | string }[]; total: number | string; paid_amount: number | string; paid_at: string | null; bank: string | null; invoice_number: string | null };
export type ReceiptPayment = {
  id: string; period: string; total: number; paid: number; paidAt: string | null; method: string | null; invoiceNumber: string | null;
  /** Part of the payment that certainly belongs to the listed sessions. */
  applied: number;
  /** The closing also covers sessions that are not listed. */
  coversOthers: boolean;
};

/**
 * Payments exist only in the monthly closings, while the chosen range can be part of a month.
 * A settled closing pays for each of its sessions. A partial payment is never split between
 * sessions, so it counts only when every session of that closing is listed.
 */
export function receiptPayments(sessionIds: Set<string>, closings: ReceiptClosing[]): ReceiptPayment[] {
  return closings.flatMap((closing) => {
    const paid = Number(closing.paid_amount);
    const total = Number(closing.total);
    const listed = closing.sessions.filter((session) => sessionIds.has(session.id));
    if (paid <= 0 || !listed.length) return [];
    const coversOthers = listed.length < closing.sessions.length;
    const applied = paid >= total ? sumPrices(listed) : coversOthers ? 0 : paid;
    return [{ id: closing.id, period: closing.period, total, paid, paidAt: closing.paid_at, method: closing.bank, invoiceNumber: closing.invoice_number, applied, coversOthers }];
  });
}

export function buildReceipt<T extends ReceiptAppointment>(rows: T[], closings: ReceiptClosing[]) {
  // A closing keeps the price that was charged, even if the appointment is edited afterwards.
  const charged = new Map(closings.flatMap((closing) => closing.sessions.map((session) => [session.id, session.price] as const)));
  const sessions = earnedAppointments(rows).map((row) => ({ ...row, price: charged.get(row.id) ?? row.price })).sort((a, b) => Date.parse(a.start_date_time) - Date.parse(b.start_date_time));
  const active = rows.filter((row) => row.status !== 'cancelled' && row.status !== 'rejected');
  const payments = receiptPayments(new Set(sessions.map((row) => row.id)), closings);
  const cents = (value: number) => Math.round(value * 100) / 100;
  const total = cents(sumPrices(sessions));
  const received = cents(payments.reduce((sum, payment) => sum + payment.applied, 0));
  return { sessions, payments, total, received, balance: cents(total - received), leftOut: active.length - sessions.length };
}

/** The chosen dates; an open end uses the first or last listed session. */
export function receiptRange(from: string, to: string, sessions: { start_date_time: string }[]) {
  const day = (row?: { start_date_time: string }) => (row ? clinicDate(new Date(row.start_date_time)) : '');
  return { from: from || day(sessions[0]), to: to || day(sessions.at(-1)) };
}

export function receiptHref(client: string, from: string, to: string) {
  return { pathname: '/reports/receipt', query: { client, ...(from && { from }), ...(to && { to }) } };
}

export function formatCpf(cpf: string | null | undefined) {
  const digits = (cpf ?? '').replace(/\D/g, '');
  return digits.length === 11 ? digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : cpf ?? '';
}
