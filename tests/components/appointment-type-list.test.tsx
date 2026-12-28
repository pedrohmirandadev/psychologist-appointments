// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MoneyInputProps } from '@/components/ui/money-input';

const actions = vi.hoisted(() => ({ createServiceAction: vi.fn(), updateServiceAction: vi.fn(), setDefaultServiceAction: vi.fn(), deleteServiceAction: vi.fn() }));
vi.mock('@/features/appointments/type-actions', () => actions);
vi.mock('@/components/ui/money-input', () => ({
  MoneyInput: ({ value, onChange }: MoneyInputProps) => <input inputMode="decimal" value={value ?? ''} onChange={(event) => onChange?.(event.target.value === '' ? null : Number(event.target.value))} />,
}));

import { AppointmentTypeForm } from '@/features/appointments/components/appointment-type-form';
import { AppointmentTypeList } from '@/features/appointments/components/appointment-type-list';

const online = { id: 's1', name: 'Consulta online', description: null, default_duration: 60, default_price: 120, color: '#1d6a73', is_active: true, is_default: true, is_remote: true };
const onsite = { ...online, id: 's2', name: 'Consulta presencial', default_price: 160, is_default: false, is_remote: false };

// jsdom has no modal dialogs; the component falls back to the `open` attribute.
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) { this.removeAttribute('open'); };

beforeEach(() => { for (const action of Object.values(actions)) action.mockReset().mockResolvedValue({ ok: true }); });

describe('AppointmentTypeForm', () => {
  it('starts at 60 minutes and asks for a price instead of saving 0', async () => {
    render(<AppointmentTypeForm locale="pt-BR" />);
    expect(screen.getByLabelText(/Duração/)).toHaveValue(60);
    await userEvent.type(screen.getByLabelText(/Nome do serviço/), 'Consulta online');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar serviço' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Informe o valor do serviço');
    expect(actions.createServiceAction).not.toHaveBeenCalled();
  });

  it('creates a service with format and default flag', async () => {
    render(<AppointmentTypeForm locale="pt-BR" />);
    await userEvent.type(screen.getByLabelText(/Nome do serviço/), 'Consulta online');
    await userEvent.type(screen.getByLabelText(/Valor padrão/), '120');
    await userEvent.click(screen.getByRole('button', { name: 'Online' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /Serviço padrão/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar serviço' }));
    await waitFor(() => expect(actions.createServiceAction).toHaveBeenCalledWith({ name: 'Consulta online', description: '', defaultDuration: 60, defaultPrice: 120, color: '#1d6a73', isRemote: true, isDefault: true }));
    expect(await screen.findByRole('status')).toHaveTextContent('Serviço adicionado.');
  });
});

describe('AppointmentTypeList', () => {
  it('marks the default and lets another service take its place', async () => {
    render(<AppointmentTypeList services={[online, onsite]} locale="pt-BR" />);
    expect(screen.getByText('Padrão')).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: /Tornar padrão/ });
    expect(buttons).toHaveLength(1);
    await userEvent.click(buttons[0]);
    expect(actions.setDefaultServiceAction).toHaveBeenCalledWith('s2');
    expect(await screen.findByRole('status')).toHaveTextContent('Consulta presencial agora é o serviço padrão.');
  });

  it('edits with the current values and closes on success', async () => {
    render(<AppointmentTypeList services={[online, onsite]} locale="pt-BR" />);
    await userEvent.click(screen.getByRole('button', { name: 'Editar Consulta presencial' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText(/Valor padrão/)).toHaveValue('160');
    expect(dialog.getByRole('button', { name: 'Presencial' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.clear(dialog.getByLabelText(/Valor padrão/));
    await userEvent.type(dialog.getByLabelText(/Valor padrão/), '0');
    await userEvent.click(dialog.getByRole('button', { name: 'Salvar alterações' }));
    await waitFor(() => expect(actions.updateServiceAction).toHaveBeenCalledWith('s2', expect.objectContaining({ name: 'Consulta presencial', defaultPrice: 0, isRemote: false })));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('confirms the removal and keeps the dialog open with the reason when refused', async () => {
    actions.deleteServiceAction.mockResolvedValue({ ok: false, error: 'Há pedidos de clientes que usam este serviço.' });
    render(<AppointmentTypeList services={[online, onsite]} locale="pt-BR" />);
    await userEvent.click(screen.getByRole('button', { name: 'Remover Consulta online' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText(/atendimentos existentes são mantidos/)).toBeInTheDocument();
    expect(dialog.getByText(/Este é o serviço padrão/)).toBeInTheDocument();
    expect(actions.deleteServiceAction).not.toHaveBeenCalled();
    await userEvent.click(dialog.getByRole('button', { name: 'Remover serviço' }));
    expect(actions.deleteServiceAction).toHaveBeenCalledWith('s1');
    expect(await dialog.findByRole('alert')).toHaveTextContent('Há pedidos de clientes');
  });
});
