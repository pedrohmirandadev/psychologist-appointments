import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ requireAdminAction: vi.fn(), revalidatePath: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/lib/auth', () => ({ requireAdminAction: mocks.requireAdminAction }));
vi.mock('@/lib/request-locale', () => ({ getRequestLocale: async () => 'pt-BR' }));

import { createServiceAction, deleteServiceAction, setDefaultServiceAction, updateServiceAction } from '@/features/appointments/type-actions';
import { appointmentTypeFormSchema, NEW_APPOINTMENT_TYPE } from '@/features/appointments/type-schema';

const valid = { ...NEW_APPOINTMENT_TYPE, name: 'Consulta online', defaultPrice: 120, isRemote: true };
const ID = '7d9f3c52-6a3f-4b0e-9c1a-2f5d8e7b1a34';
const messages = (input: unknown) => appointmentTypeFormSchema(true).safeParse(input).error?.issues.map((issue) => issue.message);

describe('appointment type schema', () => {
  it('starts new services at 60 minutes with an empty price', () => {
    expect(NEW_APPOINTMENT_TYPE).toMatchObject({ defaultDuration: 60, defaultPrice: null, isDefault: false });
  });

  it('rejects an empty price but accepts zero', () => {
    expect(messages({ ...valid, defaultPrice: null })).toEqual(['Informe o valor do serviço. Use 0 se for gratuito.']);
    expect(messages({ ...valid, defaultPrice: undefined })).toEqual(['Informe o valor do serviço. Use 0 se for gratuito.']);
    expect(appointmentTypeFormSchema(true).parse({ ...valid, defaultPrice: 0 }).defaultPrice).toBe(0);
  });

  it('only accepts durations an appointment can have', () => {
    for (const defaultDuration of [NaN, 10, 481, 50.5]) expect(messages({ ...valid, defaultDuration })?.[0]).toBe('Informe uma duração entre 15 e 480 minutos.');
    expect(messages({ ...valid, defaultDuration: 480 })).toBeUndefined();
  });

  it('localizes messages', () => {
    expect(appointmentTypeFormSchema(false).safeParse({ ...valid, name: ' ' }).error?.issues[0].message).toBe('Enter the service name.');
  });
});

describe('service actions', () => {
  const query = { insert: vi.fn(), update: vi.fn(), delete: vi.fn(), eq: vi.fn(), select: vi.fn(), maybeSingle: vi.fn() };
  beforeEach(() => {
    vi.clearAllMocks();
    for (const name of ['insert', 'update', 'delete', 'eq', 'select'] as const) query[name].mockReturnValue(query);
    query.maybeSingle.mockResolvedValue({ data: { id: ID }, error: null });
    mocks.requireAdminAction.mockResolvedValue({ supabase: { from: () => query } });
  });

  it('creates a service and refreshes the whole shell', async () => {
    expect(await createServiceAction(valid)).toEqual({ ok: true });
    expect(query.insert).toHaveBeenCalledWith({ name: 'Consulta online', description: null, default_duration: 60, default_price: 120, color: '#1d6a73', is_remote: true, is_default: false });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('fails when no row was affected', async () => {
    query.maybeSingle.mockResolvedValue({ data: null, error: null });
    for (const result of [await updateServiceAction(ID, valid), await setDefaultServiceAction(ID), await deleteServiceAction(ID)]) {
      expect(result).toEqual({ ok: false, error: expect.stringContaining('Serviço não encontrado') });
    }
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('explains that client requests block the removal', async () => {
    query.maybeSingle.mockResolvedValue({ data: null, error: { code: '23503', message: 'fk' } });
    expect(await deleteServiceAction(ID)).toEqual({ ok: false, error: expect.stringContaining('pedidos de clientes') });
    expect(query.eq).toHaveBeenCalledWith('id', ID);
  });

  it('refuses non-admins and invalid ids without touching the table', async () => {
    mocks.requireAdminAction.mockRejectedValue(new Error('no'));
    expect(await deleteServiceAction(ID)).toMatchObject({ ok: false });
    expect(await deleteServiceAction('x')).toMatchObject({ ok: false });
    expect(query.delete).not.toHaveBeenCalled();
  });
});
