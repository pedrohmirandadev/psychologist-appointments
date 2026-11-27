import { describe, expect, it } from 'vitest';
import { billingTotals, closingSummaryText, outstandingAmount, suggestedDueDate } from '@/features/clinic/billing';

const closing = {
  id: '1', client_id: 'c1', period: '2026-10-01', session_count: 2, total: 440, paid_amount: 200,
  sessions: [
    { id: 's1', date: '2026-10-06T13:00:00Z', price: 220, title: 'Sessão', is_remote: true, modality_confirmed: true },
    { id: 's2', date: '2026-10-20T13:00:00Z', price: 220, title: 'Sessão', is_remote: false, modality_confirmed: true },
  ],
};

describe('billing helpers', () => {
  it('computes the outstanding balance per closing and in total', () => {
    expect(outstandingAmount(closing)).toBe(240);
    expect(billingTotals([closing, { ...closing, total: '100', paid_amount: '100', session_count: 1 }]))
      .toEqual({ total: 540, paid: 300, sessions: 3, outstanding: 240 });
  });

  it('suggests collection on the billing day of the following month', () => {
    expect(suggestedDueDate('2026-10-01', 10)?.toISOString().slice(0, 10)).toBe('2026-11-10');
    expect(suggestedDueDate('2026-12-01', 5)?.toISOString().slice(0, 10)).toBe('2027-01-05');
    expect(suggestedDueDate('2026-10-01', null)).toBeNull();
  });

  it('writes a copyable summary with dates and amounts in each language', () => {
    const pt = closingSummaryText(closing, 'Ana Souza', 'pt-BR').replace(/\s/g, ' ');
    expect(pt).toContain('Olá, Ana Souza!');
    expect(pt).toContain('2 sessões (06/10, 20/10)');
    expect(pt).toContain('total R$ 440,00');
    expect(pt).toContain('Saldo: R$ 240,00');
    const en = closingSummaryText(closing, 'Ana Souza', 'en-US');
    expect(en).toContain('2026-10 closing');
    expect(en).toContain('Balance: R$240.00');
  });
});
