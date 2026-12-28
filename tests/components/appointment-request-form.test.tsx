// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.hoisted(() => vi.fn());
vi.mock('@/features/appointments/actions', () => ({ requestAppointmentAction: request }));
// The picker has its own tests; here only its value matters.
vi.mock('@/components/ui/date-picker', () => ({ DatePicker: ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => (
  <input aria-label={label} type="datetime-local" value={value} onChange={(event) => onChange(event.target.value)} />
) }));

import { AppointmentRequestForm } from '@/features/appointments/components/appointment-request-form';
import { DEFAULT_ONSITE_LOCATION } from '@/lib/clinic-location';

const types = [
  { id: 'online', name: 'Consulta online', default_duration: 60, default_price: 120, is_remote: true },
  { id: 'onsite', name: 'Consulta presencial', default_duration: 60, default_price: 160, is_remote: false },
];

describe('AppointmentRequestForm', () => {
  beforeEach(() => { request.mockReset().mockResolvedValue({ ok: true }); });

  it('follows the service’s format, fills the clinic address and sends without a title', async () => {
    render(<AppointmentRequestForm locale="pt-BR" appointmentTypes={types} />);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /Serviço/ }), 'onsite');
    expect(screen.getByRole('textbox', { name: /Local/ })).toHaveValue(DEFAULT_ONSITE_LOCATION);
    expect(screen.getByRole('textbox', { name: /Valor/ })).toHaveValue('160,00');
    fireEvent.change(screen.getByLabelText('Data e horário desejados'), { target: { value: '2026-12-02T13:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(expect.objectContaining({ title: null, appointmentTypeId: 'onsite', isRemote: false, price: 160, location: DEFAULT_ONSITE_LOCATION, preferredStart: '2026-12-02T16:00:00.000Z' })));
    expect(await screen.findByRole('status')).toHaveTextContent('Pedido enviado');
  });

  it('shows the reason when the clinic cannot take the time', async () => {
    request.mockResolvedValue({ ok: false, error: 'Esse horário já está reservado.' });
    render(<AppointmentRequestForm locale="pt-BR" appointmentTypes={types} />);
    await userEvent.selectOptions(screen.getByRole('combobox', { name: /Serviço/ }), 'online');
    fireEvent.change(screen.getByLabelText('Data e horário desejados'), { target: { value: '2026-12-02T13:00' } });
    await userEvent.click(screen.getByRole('button', { name: 'Enviar pedido' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Esse horário já está reservado.');
  });
});
