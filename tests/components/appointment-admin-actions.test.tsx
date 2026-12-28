// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installDialog } from '../dialog';

const actions = vi.hoisted(() => ({ updateAppointmentRequestAction: vi.fn(), updateAppointmentStatusAction: vi.fn() }));
vi.mock('@/features/appointments/actions', () => actions);

import { AppointmentAdminActions } from '@/features/appointments/components/appointment-admin-actions';
import { AppointmentWorkspaceProvider } from '@/features/appointments/components/appointment-workspace';

const notify = vi.fn();
const show = (props: Partial<React.ComponentProps<typeof AppointmentAdminActions>>) => render(
  <AppointmentWorkspaceProvider value={{ clients: [], appointmentTypes: [], notify }}><AppointmentAdminActions id="a1" status="approved" locale="pt-BR" {...props} /></AppointmentWorkspaceProvider>,
);

installDialog();

describe('AppointmentAdminActions', () => {
  beforeEach(() => {
    notify.mockReset();
    for (const action of Object.values(actions)) action.mockReset().mockResolvedValue({ ok: true });
  });

  it('approves a pending request without confirmation', async () => {
    show({ id: 'r1', status: 'pending', request: true });
    expect(screen.queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Aprovar' }));
    await waitFor(() => expect(actions.updateAppointmentRequestAction).toHaveBeenCalledWith('r1', 'approved'));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Pedido aprovado e incluído na agenda.'));
  });

  it.each(['pending', 'approved'])('asks in the app before cancelling a %s appointment', async (status) => {
    show({ status });
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    const dialog = screen.getByRole('dialog', { name: 'Cancelar este atendimento?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Voltar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(actions.updateAppointmentStatusAction).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar atendimento' }));
    expect(actions.updateAppointmentStatusAction).toHaveBeenCalledWith('a1', 'cancelled');
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Atendimento cancelado.'));
  });

  it('shows the returned error when an update fails', async () => {
    actions.updateAppointmentStatusAction.mockResolvedValue({ ok: false, error: 'Horário em conflito.' });
    show({});
    await userEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Horário em conflito.');
    expect(notify).not.toHaveBeenCalled();
  });

  it('renders nothing for final states', () => {
    const { container } = show({ status: 'completed', locale: 'en-US' });
    expect(container).toBeEmptyDOMElement();
  });
});
