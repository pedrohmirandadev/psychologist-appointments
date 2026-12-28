// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';

const actions = vi.hoisted(() => ({ saveClientAction: vi.fn() }));
vi.mock('@/features/clients/actions', () => actions);

import { ClientForm } from '@/features/clients/components/client-form';

it('fills and locks the birthday from the birth date, and submits both', async () => {
  actions.saveClientAction.mockResolvedValue({ ok: true });
  render(<ClientForm client={null} locale="pt-BR" onSaved={() => {}} onCancel={() => {}} onBusyChange={() => {}} />);
  const day = screen.getByLabelText(/Dia do aniversário/);
  const month = screen.getByLabelText(/Mês do aniversário/);
  await userEvent.type(screen.getByLabelText(/Nome completo/), 'Pessoa Exemplo');
  await userEvent.type(screen.getByLabelText('Data de nascimento'), '15031990');
  expect(day).toHaveValue(15);
  expect(day).toBeDisabled();
  expect(month).toHaveValue(3);
  await userEvent.type(screen.getByLabelText('Valor online'), '120');
  await userEvent.click(screen.getByRole('button', { name: 'Salvar cliente' }));
  await waitFor(() => expect(actions.saveClientAction).toHaveBeenCalled());
  expect(actions.saveClientAction.mock.calls[0][0]).toMatchObject({ birthDate: '1990-03-15', birthdayDay: 15, birthdayMonth: 3, defaultRemotePrice: 120, defaultOnsitePrice: null });
});

it('unlocks the birthday when the birth date is cleared', async () => {
  render(<ClientForm client={null} locale="pt-BR" onSaved={() => {}} onCancel={() => {}} onBusyChange={() => {}} />);
  const date = screen.getByLabelText('Data de nascimento');
  await userEvent.type(date, '15031990');
  await userEvent.clear(date);
  expect(screen.getByLabelText(/Dia do aniversário/)).toBeEnabled();
  expect(screen.getByLabelText(/Dia do aniversário/)).toHaveValue(15);
});
