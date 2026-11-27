import { describe, expect, it } from 'vitest';
import { filterClients, normalizeText } from '@/features/clients/search';

const clients = [
  { full_name: 'João Pereira', email: 'joao@exemplo.test', phone: '(11) 98765-4321', cpf: null },
  { full_name: 'Ana Souza', email: null, phone: null, cpf: '52998224725' },
  { full_name: 'Bruno Lima', email: 'bruno@exemplo.test', phone: null, cpf: null },
];

describe('client search', () => {
  it('ignores accents and case', () => {
    expect(normalizeText('JOÃO Pérez')).toBe('joao perez');
    expect(filterClients(clients, 'joao').map((c) => c.full_name)).toEqual(['João Pereira']);
  });

  it('returns everyone for an empty query', () => {
    expect(filterClients(clients, '   ')).toHaveLength(3);
  });

  it('matches email and digits inside formatted phone and CPF numbers', () => {
    expect(filterClients(clients, 'bruno@').map((c) => c.full_name)).toEqual(['Bruno Lima']);
    expect(filterClients(clients, '98765').map((c) => c.full_name)).toEqual(['João Pereira']);
    expect(filterClients(clients, '529.982').map((c) => c.full_name)).toEqual(['Ana Souza']);
  });

  it('returns nothing when no field matches', () => {
    expect(filterClients(clients, 'zzz')).toEqual([]);
  });
});
