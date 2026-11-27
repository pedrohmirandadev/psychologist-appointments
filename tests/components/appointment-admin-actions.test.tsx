// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const actions = vi.hoisted(() => ({ updateAppointmentRequestAction: vi.fn(), updateAppointmentStatusAction: vi.fn() }));
vi.mock('@/features/appointments/actions', () => actions);

import { AppointmentAdminActions } from '@/features/appointments/components/appointment-admin-actions';

describe('AppointmentAdminActions', () => {
  beforeEach(() => { actions.updateAppointmentRequestAction.mockReset(); actions.updateAppointmentStatusAction.mockReset(); });

  it('approves a pending request without confirmation', async () => {
    actions.updateAppointmentRequestAction.mockResolvedValue(undefined);
    render(<AppointmentAdminActions id="r1" status="pending" request locale="pt-BR" />);
    await userEvent.click(screen.getByRole('button', { name: 'Aprovar' }));
    await waitFor(() => expect(actions.updateAppointmentRequestAction).toHaveBeenCalledWith('r1', 'approved'));
  });

  it('asks before cancelling and does nothing if declined', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<AppointmentAdminActions id="a1" status="approved" locale="pt-BR" />);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(confirm).toHaveBeenCalled();
    expect(actions.updateAppointmentStatusAction).not.toHaveBeenCalled();
  });

  it('shows the server error when an update fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    actions.updateAppointmentStatusAction.mockRejectedValue(new Error('Horário em conflito.'));
    render(<AppointmentAdminActions id="a1" status="approved" locale="pt-BR" />);
    await userEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Horário em conflito.');
  });

  it('renders nothing for final states', () => {
    const { container } = render(<AppointmentAdminActions id="a1" status="completed" locale="en-US" />);
    expect(container).toBeEmptyDOMElement();
  });
});
