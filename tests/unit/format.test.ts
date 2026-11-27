import { describe, expect, it } from 'vitest';
import { capitalize, clinicDateParts, formatClinicDate, formatClinicTime, formatClinicTimeRange, formatCurrency, formatPlainDate, initials } from '@/lib/format';

// Normalize the narrow/no-break spaces Intl uses in currency output.
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('formatCurrency', () => {
  it('formats BRL for both locales', () => {
    expect(plain(formatCurrency(1234.5, 'pt-BR'))).toBe('R$ 1.234,50');
    expect(plain(formatCurrency('220', 'en-US'))).toBe('R$220.00');
  });

  it('treats null, undefined and invalid values as zero', () => {
    expect(plain(formatCurrency(null, 'pt-BR'))).toBe('R$ 0,00');
    expect(plain(formatCurrency(undefined, 'pt-BR'))).toBe('R$ 0,00');
    expect(plain(formatCurrency('abc', 'pt-BR'))).toBe('R$ 0,00');
  });

  it('drops cents in compact mode', () => {
    expect(plain(formatCurrency(1999.99, 'pt-BR', { compact: true }))).toBe('R$ 2.000');
  });
});

describe('clinic time zone formatting', () => {
  it('always renders times in São Paulo, regardless of the instant’s offset', () => {
    expect(formatClinicTime('2026-11-27T12:30:00Z', 'pt-BR')).toBe('09:30');
    expect(formatClinicTimeRange('2026-11-27T12:00:00Z', '2026-11-27T12:50:00Z', 'en-US')).toBe('09:00–09:50');
  });

  it('keeps late-evening sessions on the clinic day', () => {
    // 01:00 UTC on the 28th is still the evening of the 27th in São Paulo.
    expect(formatClinicDate('2026-11-28T01:00:00Z', 'en-US', 'short')).toBe('11/27');
    expect(clinicDateParts('2026-11-28T01:00:00Z', 'pt-BR')).toMatchObject({ day: '27', month: 'nov' });
  });

  it('renders plain dates without drifting a day', () => {
    expect(formatPlainDate('2026-01-01', 'en-US', 'medium')).toBe('Jan 1, 2026');
    expect(capitalize(formatPlainDate('2026-11-28', 'pt-BR', 'weekday'))).toMatch(/^Sáb/);
  });
});

describe('text helpers', () => {
  it('capitalizes only the first letter', () => {
    expect(capitalize('sexta-feira, 27 de novembro')).toBe('Sexta-feira, 27 de novembro');
    expect(capitalize('')).toBe('');
  });

  it('builds up to two initials from names and emails', () => {
    expect(initials('Ana Maria Souza')).toBe('AS');
    expect(initials('bruno')).toBe('B');
    expect(initials('marina.duarte@clinic.test')).toBe('MD');
    expect(initials('   ')).toBe('?');
    expect(initials(null)).toBe('?');
  });
});
