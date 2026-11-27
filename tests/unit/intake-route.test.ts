import { beforeEach, describe, expect, it, vi } from 'vitest';

type Row = Record<string, unknown> & { id: string };
const db = vi.hoisted(() => ({ clients: [] as Row[], failInsert: null as null | { code: string; message: string } }));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/supabase/service', () => ({
  // Minimal stand-in for the supabase-js query builder used by the route.
  createSupabaseServiceClient: () => ({
    from: () => {
      const filters: Array<(row: Row) => boolean> = [];
      const builder = {
        select: () => builder,
        eq: (column: string, value: unknown) => { filters.push((row) => row[column] === value); return builder; },
        ilike: (column: string, value: string) => { filters.push((row) => String(row[column]).toLowerCase() === value.toLowerCase()); return builder; },
        limit: async () => ({ data: db.clients.filter((row) => filters.every((f) => f(row))), error: null }),
        maybeSingle: async () => ({ data: db.clients.find((row) => filters.every((f) => f(row))) ?? null, error: null }),
        insert: (row: Record<string, unknown>) => ({
          select: () => ({
            single: async () => {
              if (db.failInsert) return { data: null, error: db.failInsert };
              const created = { ...row, id: `client-${db.clients.length + 1}` };
              db.clients.push(created);
              return { data: { id: created.id }, error: null };
            },
          }),
        }),
        update: (row: Record<string, unknown>) => ({
          eq: async (_column: string, id: string) => {
            const target = db.clients.find((client) => client.id === id);
            if (target) Object.assign(target, row);
            return { error: null };
          },
        }),
      };
      return builder;
    },
  }),
}));

import { POST } from '@/app/api/intake/route';

const SECRET = 's'.repeat(48);
const body = { name: 'Maria da Silva', cpf: '529.982.247-25', birthDate: '1990-03-14', phone: '(11) 98888-7777', rg: '12.345.678-9' };
const request = (payload: unknown, auth = `Bearer ${SECRET}`) => new Request('http://localhost/api/intake', {
  method: 'POST', headers: { 'content-type': 'application/json', authorization: auth }, body: typeof payload === 'string' ? payload : JSON.stringify(payload),
}) as unknown as Parameters<typeof POST>[0];

describe('POST /api/intake', () => {
  beforeEach(() => {
    db.clients = [];
    db.failInsert = null;
    vi.stubEnv('INTAKE_WEBHOOK_SECRET', SECRET);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('is disabled until a secret is configured', async () => {
    vi.stubEnv('INTAKE_WEBHOOK_SECRET', '');
    expect((await POST(request(body))).status).toBe(503);
  });

  it('rejects a wrong or missing secret without touching the database', async () => {
    expect((await POST(request(body, 'Bearer wrong-secret-wrong-secret-wrong'))).status).toBe(401);
    expect((await POST(request(body, ''))).status).toBe(401);
    expect(db.clients).toHaveLength(0);
  });

  it('rejects malformed and oversized bodies', async () => {
    expect((await POST(request('{not json'))).status).toBe(400);
    expect((await POST(request({ cpf: '1' }))).status).toBe(400);
    expect((await POST(request({ ...body, address: 'x'.repeat(70_000) }))).status).toBe(413);
  });

  it('creates a client on the first submission', async () => {
    const response = await POST(request(body));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ clientId: 'client-1', status: 'created' });
    expect(db.clients[0]).toMatchObject({ full_name: 'Maria da Silva', cpf: '52998224725', birth_date: '1990-03-14' });
  });

  it('updates the same client when the CPF submits again', async () => {
    await POST(request(body));
    const response = await POST(request({ ...body, phone: '(11) 90000-0000' }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ clientId: 'client-1', status: 'updated' });
    expect(db.clients).toHaveLength(1);
    expect(db.clients[0].phone).toBe('(11) 90000-0000');
  });

  it('without a valid CPF, reuses only an exact name and birth date match', async () => {
    const noCpf = { ...body, cpf: '000' };
    await POST(request(noCpf));
    expect((await POST(request({ ...noCpf, name: 'maria da silva' }))).status).toBe(200);
    expect((await POST(request({ ...noCpf, birthDate: '1991-01-01' }))).status).toBe(201);
    expect(db.clients).toHaveLength(2);
  });

  it('returns 500 without leaking details when the database fails', async () => {
    db.failInsert = { code: '42501', message: 'permission denied for table clients' };
    const response = await POST(request(body));
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain('permission');
  });
});
