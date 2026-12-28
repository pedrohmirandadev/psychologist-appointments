import { describe, expect, it } from 'vitest';
import { filterClients, isSameName, matchClientNames, normalizeText } from '@/features/clients/search';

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

describe('matchClientNames', () => {
  const names = (query: string, list: string[]) => matchClientNames(list.map((full_name) => ({ full_name })), query).map((client) => client.full_name);

  it('finds names with or without accents, in both directions', () => {
    expect(names('Joao', ['João Silva', 'Ana'])).toEqual(['João Silva']);
    expect(names('João', ['Joao Silva', 'Ana'])).toEqual(['Joao Silva']);
  });
  it('ranks names that start with the text first, then other words, and keeps everyone', () => {
    expect(names('ana', ['Juliana Reis', 'Maria Ana Dias', 'Ana Souza', 'Ána Alves', 'Bruno'])).toEqual(['Ána Alves', 'Ana Souza', 'Maria Ana Dias', 'Juliana Reis']);
    expect(names('cliente', Array.from({ length: 150 }, (_, index) => `Cliente ${index}`))).toHaveLength(150);
  });
  it('recognizes the same name despite accents, case and spaces', () => {
    expect(isSameName(' JOAO  silva', 'João Silva')).toBe(true);
    expect(isSameName('João', 'João Silva')).toBe(false);
  });
});
