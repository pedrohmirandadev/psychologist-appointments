import { describe, expect, it } from 'vitest';
import { buildReceipt, formatCpf, receiptHref, receiptRange, type ReceiptAppointment, type ReceiptClosing } from '@/features/reports/receipt';

const session = (id: string, day: string, extra: Partial<ReceiptAppointment> = {}): ReceiptAppointment => ({ id, client_id: 'ana', start_date_time: `2026-11-${day}T13:00:00Z`, price: 120, status: 'completed', price_confirmed: true, duration: 60, appointment_type_id: null, is_remote: true, modality_confirmed: true, ...extra });
const closing = (ids: string[], paid: number): ReceiptClosing => ({ id: 'c', period: '2026-11-01', sessions: ids.map((id) => ({ id, price: 120 })), total: ids.length * 120, paid_amount: paid, paid_at: '2026-12-05', bank: 'Pix', invoice_number: null });
const rows = [session('b', '10'), session('a', '03')];

describe('receipt', () => {
  it('lists sessions in order and counts a settled closing', () => {
    const receipt = buildReceipt(rows, [closing(['a', 'b'], 240)]);
    expect(receipt.sessions.map((row) => row.id)).toEqual(['a', 'b']);
    expect(receipt).toMatchObject({ total: 240, received: 240, balance: 0, leftOut: 0 });
  });
  it('counts only the listed sessions when the range is part of a settled month', () => {
    const receipt = buildReceipt([rows[1]], [closing(['a', 'b'], 240)]);
    expect(receipt).toMatchObject({ total: 120, received: 120, balance: 0 });
    expect(receipt.payments[0].coversOthers).toBe(true);
  });
  it('counts a partial payment only when the whole closing is listed', () => {
    expect(buildReceipt(rows, [closing(['a', 'b'], 100)])).toMatchObject({ received: 100, balance: 140 });
    const part = buildReceipt([rows[1]], [closing(['a', 'b'], 100)]);
    expect(part.received).toBe(0);
    expect(part.payments).toHaveLength(1);
  });
  it('never claims a payment without a paid closing or for a session added later', () => {
    expect(buildReceipt(rows, [])).toMatchObject({ received: 0, balance: 240, payments: [] });
    expect(buildReceipt(rows, [closing(['a', 'b'], 0)]).payments).toEqual([]);
    expect(buildReceipt([...rows, session('late', '20')], [closing(['a', 'b'], 240)])).toMatchObject({ total: 360, received: 240, balance: 120 });
  });
  it('keeps the charged price when the appointment is edited after the closing', () => {
    for (const price of [100, 160]) {
      const edited = rows.map((row) => ({ ...row, price }));
      const receipt = buildReceipt(edited, [closing(['a', 'b'], 240)]);
      expect(receipt).toMatchObject({ total: 240, received: 240, balance: 0 });
      expect(receipt.sessions.map((row) => row.price)).toEqual([120, 120]);
      expect(buildReceipt(edited, []).total).toBe(price * 2);
    }
  });
  it('leaves out pending, unconfirmed and cancelled sessions, reporting only the first two', () => {
    const receipt = buildReceipt([...rows, session('p', '11', { status: 'pending' }), session('u', '12', { price_confirmed: false }), session('x', '13', { status: 'cancelled' })], []);
    expect(receipt.sessions).toHaveLength(2);
    expect(receipt.leftOut).toBe(2);
  });
  it('formats the range, link and CPF', () => {
    expect(receiptRange('', '', [rows[1], rows[0]])).toEqual({ from: '2026-11-03', to: '2026-11-10' });
    expect(receiptRange('2026-11-01', '2026-11-30', [])).toEqual({ from: '2026-11-01', to: '2026-11-30' });
    expect(receiptHref('id', '2026-11-01', '')).toEqual({ pathname: '/reports/receipt', query: { client: 'id', from: '2026-11-01' } });
    expect(formatCpf('52998224725')).toBe('529.982.247-25');
    expect(formatCpf(null)).toBe('');
  });
});
