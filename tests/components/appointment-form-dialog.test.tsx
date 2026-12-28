// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installDialog } from '../dialog';

const actions = vi.hoisted(() => ({ createAppointmentAction: vi.fn(), updateAppointmentAction: vi.fn() }));
vi.mock('@/features/appointments/actions', () => actions);
vi.mock('@/features/clinic/actions', () => ({ getOnsiteDaysAction: vi.fn().mockResolvedValue([]) }));
// The picker has its own tests; here only its value matters.
vi.mock('@/components/ui/date-picker', () => ({ DatePicker: ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => (
  <input aria-label={label} type="datetime-local" value={value} onChange={(event) => onChange(event.target.value)} />
) }));

import { AppointmentFormDialog } from '@/features/appointments/components/appointment-form-dialog';
import { DEFAULT_ONSITE_LOCATION } from '@/lib/clinic-location';

const types = [
  { id: 'online', name: 'Consulta online', default_duration: 60, default_price: 120, is_default: true, is_remote: true },
  { id: 'onsite', name: 'Consulta presencial', default_duration: 60, default_price: 160, is_default: false, is_remote: false },
];
const clients = [{ id: 'c1', full_name: 'João Silva', phone: null, cpf: null, default_remote_price: null, default_onsite_price: null }];
const imported = {
  id: 'a1', rawTitle: null, clientId: 'c1', person: 'João Silva', appointmentTypeId: null as string | null, type: 'Atendimento', start: new Date('2026-12-02T16:00:00Z'), end: new Date('2026-12-02T17:00:00Z'),
  priceValue: 0, priceConfirmed: false, isRemote: true, modalityConfirmed: false, notes: 'Importado de AGENDA!B2',
};
const show = (appointment?: typeof imported) => {
  const callbacks = { onClose: vi.fn(), onSaved: vi.fn() };
  render(<AppointmentFormDialog locale="pt-BR" appointmentTypes={types} clients={clients} appointment={appointment} {...callbacks} />);
  return callbacks;
};
const price = () => screen.getByRole('textbox', { name: /Valor/ });

installDialog();

describe('AppointmentFormDialog', () => {
  beforeEach(() => { for (const action of Object.values(actions)) action.mockReset().mockResolvedValue({ ok: true }); });

  it('creates from the default service without a title', async () => {
    const { onSaved } = show();
    expect(screen.getByRole('combobox', { name: /Serviço/ })).toHaveValue('online');
    expect(price()).toHaveValue('120,00');
    await userEvent.type(screen.getByRole('combobox', { name: /Cliente/ }), 'joao silva');
    fireEvent.change(screen.getByLabelText('Data e hora'), { target: { value: '2026-12-02T13:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Criar atendimento' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(actions.createAppointmentAction).toHaveBeenCalledWith(expect.objectContaining({ title: null, clientId: 'c1', appointmentTypeId: 'online', price: 120, startDateTime: '2026-12-02T16:00:00.000Z' }));
  });

  it('switches service, price and place with the format, but keeps a typed price', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Presencial' }));
    expect(screen.getByRole('combobox', { name: /Serviço/ })).toHaveValue('onsite');
    expect(price()).toHaveValue('160,00');
    expect(screen.getByRole('textbox', { name: /Local/ })).toHaveValue(DEFAULT_ONSITE_LOCATION);
    await userEvent.clear(price());
    await userEvent.type(price(), '90');
    await userEvent.click(screen.getByRole('button', { name: 'Online' }));
    expect(price()).toHaveValue('90,00');
  });

  it('keeps the form open and announces the conflict', async () => {
    actions.updateAppointmentAction.mockResolvedValue({ ok: false, error: 'Horário já ocupado: Maria Silva' });
    const { onSaved } = show(imported);
    await userEvent.type(screen.getByRole('textbox', { name: /Título/ }), 'Retorno');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Horário já ocupado: Maria Silva');
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: /Título/ })).toHaveValue('Retorno');
  });

  it('edits an unconfirmed import without confirming its price or format', async () => {
    const { onSaved } = show(imported);
    expect(price()).toHaveValue('');
    expect(screen.getByText(/Valor a confirmar/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Online' })).toHaveAttribute('aria-pressed', 'false');
    await userEvent.type(screen.getByRole('textbox', { name: /Título/ }), 'Retorno');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(actions.updateAppointmentAction).toHaveBeenCalledWith({ id: 'a1', title: 'Retorno' });
  });

  it('keeps an inactive service selected', async () => {
    const { onClose } = show({ ...imported, appointmentTypeId: 'old', type: 'Avaliação' });
    expect(screen.getByRole('combobox', { name: /Serviço/ })).toHaveDisplayValue('Avaliação (inativo)');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    expect(actions.updateAppointmentAction).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
