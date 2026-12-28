import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireAdminAction: vi.fn(), getCurrentProfile: vi.fn(), getRequestLocale: vi.fn(), revalidatePath: vi.fn() }));
vi.mock('@/lib/auth', () => ({ requireAdminAction: mocks.requireAdminAction, getCurrentProfile: mocks.getCurrentProfile }));
vi.mock('@/lib/request-locale', () => ({ getRequestLocale: mocks.getRequestLocale }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));

import { createAppointmentAction, requestAppointmentAction, updateAppointmentAction, updateAppointmentRequestAction, updateAppointmentScheduleAction, updateAppointmentStatusAction } from '@/features/appointments/actions';
import { blockedMessage, conflictMessage } from '@/features/appointments/conflicts';

type Result = { data?: unknown; error?: { code?: string; message: string } | null };
type Call = [string, ...unknown[]];

/** Answers each query in order for "table.operation" and records the calls made on it. */
function database(answers: Record<string, Result[]>) {
  const queries: { key: string; calls: Call[] }[] = [];
  const answer = (key: string) => ({ data: null, error: null, ...(answers[key]?.shift() ?? {}) });
  const from = (table: string) => {
    const calls: Call[] = [];
    const builder: Record<string, unknown> = {
      then: (resolve: (value: unknown) => void) => {
        const key = `${table}.${['update', 'insert'].find((name) => calls.some(([call]) => call === name)) ?? 'select'}`;
        queries.push({ key, calls });
        resolve(answer(key));
      },
    };
    for (const name of ['select', 'update', 'insert', 'eq', 'neq', 'in', 'lt', 'gt', 'order', 'limit', 'maybeSingle', 'single']) builder[name] = (...args: unknown[]) => { calls.push([name, ...args]); return builder; };
    return builder;
  };
  const rpc = vi.fn(async (name: string, args: unknown) => { void args; return answer(`rpc.${name}`); });
  return { supabase: { from, rpc }, queries, rpc, calls: (key: string) => queries.find((query) => query.key === key)?.calls ?? [] };
}

const id = 'c958aa9a-ae67-4ae5-b331-6bc9c678ba9a';
const overlap = { code: '23P01', message: 'conflicting key value violates exclusion constraint' };
const maria = { id: 'a2', title: 'Sessão · Maria', client_id: 'c2', appointment_type_id: 't1', start_date_time: '2026-01-12T17:00:00Z', end_date_time: '2026-01-12T18:00:00Z' };
const mariaLookup = { 'appointments.select': [{ data: [maria] }], 'clients.select': [{ data: [{ id: 'c2', full_name: 'Maria Silva' }] }], 'appointment_types.select': [{ data: [{ id: 't1', name: 'Consulta online' }] }] };
const mariaMessage = 'Horário já ocupado: Maria Silva - Consulta online, seg., 12/01, das 14:00 às 15:00. Escolha outro horário ou edite o atendimento existente.';

function signIn(answers: Record<string, Result[]>) {
  const db = database(answers);
  mocks.requireAdminAction.mockResolvedValue({ supabase: db.supabase, user: { id: 'u1' } });
  mocks.getCurrentProfile.mockResolvedValue({ supabase: db.supabase, user: { id: 'u1' }, profile: { role: 'client' } });
  return db;
}

beforeEach(() => { mocks.revalidatePath.mockReset(); mocks.getRequestLocale.mockResolvedValue('pt-BR'); });

describe('messages', () => {
  const at = (client: string) => ({ client, start: maria.start_date_time, end: maria.end_date_time });
  it('lists at most three conflicts', () => {
    const message = conflictMessage(['Ana', 'Bia', 'Caio', 'Davi'].map(at), 'pt-BR');
    expect(message).toContain('Caio, seg., 12/01');
    expect(message).not.toContain('Davi');
    expect(message).toContain('entre outros. Escolha outro horário ou edite os atendimentos existentes.');
  });
  it('has generic and English versions', () => {
    expect(conflictMessage([], 'pt-BR')).toBe('Esse horário já está reservado. Escolha outro horário.');
    expect(conflictMessage([at('Ana')], 'en-US')).toContain('Ana, Mon, 01/12, 14:00 to 15:00');
  });
  it('names blocks, including those over several days', () => {
    expect(blockedMessage([{ title: 'Férias', start: '2026-01-12T11:00:00Z', end: '2026-01-14T21:00:00Z' }], 'pt-BR')).toContain('Férias, de seg., 12/01, 08:00, a qua., 14/01, 18:00');
  });
});

describe('createAppointmentAction', () => {
  const input = { title: null, clientName: 'Ana Souza', startDateTime: '2026-01-12T17:30:00.000Z', endDateTime: '2026-01-12T18:30:00.000Z', duration: 60, price: 120, isRemote: true, status: 'approved' };
  it('creates without a title', async () => {
    const db = signIn({ 'rpc.create_appointment_with_client': [{ data: 'new' }] });
    expect(await createAppointmentAction(input)).toEqual({ ok: true, id: 'new' });
    expect(db.rpc.mock.calls[0][1]).toMatchObject({ appointment_data: { title: null, price: 120 } });
  });
  it('names who holds the time', async () => {
    signIn({ 'rpc.create_appointment_with_client': [{ error: overlap }], ...structuredClone(mariaLookup) });
    expect(await createAppointmentAction(input)).toEqual({ ok: false, error: mariaMessage });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
  it('names the block', async () => {
    signIn({ 'rpc.create_appointment_with_client': [{ error: { code: '23514', message: 'Appointment overlaps an unavailable period.' } }], 'blocked_slots.select': [{ data: [{ title: 'Almoço', start_at: maria.start_date_time, end_at: maria.end_date_time }] }] });
    expect(await createAppointmentAction(input)).toMatchObject({ ok: false, error: expect.stringContaining('Almoço, seg., 12/01, das 14:00 às 15:00') });
  });
  it('returns an error instead of throwing without permission', async () => {
    mocks.requireAdminAction.mockRejectedValue(new Error('no'));
    expect(await createAppointmentAction(input)).toMatchObject({ ok: false, error: expect.stringContaining('permissão') });
  });
});

describe('updateAppointmentAction', () => {
  it('leaves an unconfirmed price and format alone', async () => {
    const db = signIn({ 'appointments.update': [{ data: [{ id }] }] });
    expect(await updateAppointmentAction({ id, title: '' })).toEqual({ ok: true });
    expect(db.calls('appointments.update')[0]).toEqual(['update', { title: null }]);
  });
  it('confirms the price and format it receives', async () => {
    const db = signIn({ 'appointments.update': [{ data: [{ id }] }] });
    await updateAppointmentAction({ id, price: 0, isRemote: false });
    expect(db.calls('appointments.update')[0][1]).toEqual({ price: 0, price_confirmed: true, is_remote: false, modality_confirmed: true });
  });
  it('excludes itself when looking for the conflict', async () => {
    const db = signIn({ 'appointments.update': [{ error: overlap }], ...structuredClone(mariaLookup) });
    expect(await updateAppointmentAction({ id, startDateTime: '2026-01-12T17:30:00.000Z', duration: 60 })).toEqual({ ok: false, error: mariaMessage });
    expect(db.calls('appointments.select')).toEqual(expect.arrayContaining([['neq', 'id', id], ['in', 'status', ['pending', 'approved']], ['lt', 'start_date_time', '2026-01-12T18:30:00.000Z'], ['gt', 'end_date_time', '2026-01-12T17:30:00.000Z']]));
  });
  it('treats zero affected rows as a failure', async () => {
    signIn({ 'appointments.update': [{ data: [] }] });
    expect(await updateAppointmentAction({ id, price: 10 })).toMatchObject({ ok: false });
  });
});

describe('status, schedule and requests', () => {
  it('cancels pending or approved appointments only, without deleting', async () => {
    const db = signIn({ 'appointments.update': [{ data: [{ id }] }] });
    expect(await updateAppointmentStatusAction(id, 'cancelled')).toEqual({ ok: true });
    expect(db.calls('appointments.update')).toEqual(expect.arrayContaining([['update', { status: 'cancelled' }], ['in', 'status', ['pending', 'approved']]]));
  });
  it('reports a cancellation that changed nothing', async () => {
    signIn({ 'appointments.update': [{ data: [] }] });
    expect(await updateAppointmentStatusAction(id, 'cancelled')).toMatchObject({ ok: false, error: expect.stringContaining('já mudou de situação') });
  });
  it('explains a drag onto an occupied time', async () => {
    signIn({ 'appointments.update': [{ error: overlap }], ...structuredClone(mariaLookup) });
    expect(await updateAppointmentScheduleAction({ id, startDateTime: '2026-01-12T17:30:00.000Z', duration: 60 })).toEqual({ ok: false, error: mariaMessage });
  });
  it('explains a request that can no longer be approved', async () => {
    signIn({ 'rpc.approve_appointment_request': [{ error: overlap }], 'appointment_requests.select': [{ data: { preferred_start: '2026-01-12T17:30:00Z', duration: 60, appointment_type_id: 't1' } }], ...structuredClone(mariaLookup) });
    expect(await updateAppointmentRequestAction(id, 'approved')).toEqual({ ok: false, error: mariaMessage });
  });
  it('never tells a client who holds the time', async () => {
    const db = signIn({ 'clients.select': [{ data: { id: 'c1' } }], 'appointment_requests.insert': [{ error: overlap }] });
    expect(await requestAppointmentAction({ appointmentTypeId: 't1', preferredStart: '2026-01-12T17:30:00.000Z' })).toEqual({ ok: false, error: 'Esse horário já está reservado. Escolha outro horário.' });
    expect(db.queries.map((query) => query.key)).toEqual(['clients.select', 'appointment_requests.insert']);
  });
});
