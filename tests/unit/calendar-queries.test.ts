import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => ({ createSupabaseServerClient: vi.fn() }));
import { readCalendarData } from '@/features/calendar/queries';

const row = { description: null, notes: null, location: null, is_remote: true, meeting_url: null, start_date_time: '2026-12-02T16:00:00Z', end_date_time: '2026-12-02T17:00:00Z', status: 'approved', price: '120.00', client_id: 'c1', appointment_type_id: 't1', modality_confirmed: true, price_confirmed: true };
const tables: Record<string, unknown[]> = {
  appointments: [
    { ...row, id: 'a1', title: null },
    { ...row, id: 'a2', title: null, appointment_type_id: null, price: 0, price_confirmed: false, notes: 'Importado de AGENDA!B2' },
    { ...row, id: 'a3', title: 'Sessão · Aninha', notes: 'Importado de AGENDA!B3' },
  ],
  blocked_slots: [], appointment_types: [{ id: 't1', name: 'Consulta online', color: '#123456' }], clients: [{ id: 'c1', full_name: 'Ana Souza' }],
};
const supabase = { from: (table: string) => {
  const query = { select: () => query, order: () => query, range: async () => ({ data: tables[table], error: null }) };
  return query;
} } as unknown as Parameters<typeof readCalendarData>[0];

describe('readCalendarData', () => {
  it('shows "client - service" without a title and keeps the raw values for editing', async () => {
    const { events } = await readCalendarData(supabase, 'pt-BR');
    expect(events[0]).toMatchObject({ title: 'Ana Souza - Consulta online', rawTitle: null, clientId: 'c1', appointmentTypeId: 't1', priceValue: 120, priceConfirmed: true });
    expect(events[1]).toMatchObject({ title: 'Ana Souza', type: 'Atendimento', priceConfirmed: false, price: 'Valor a confirmar' });
  });
  it('searches the import by the spreadsheet name, or the client when there is no title', async () => {
    const { events } = await readCalendarData(supabase, 'pt-BR');
    expect(events[1].importReviewUrl).toBe('/imports?state=imported&q=Ana%20Souza');
    expect(events[2].importReviewUrl).toBe('/imports?state=imported&q=Aninha');
  });
});
