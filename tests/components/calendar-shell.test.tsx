// @vitest-environment jsdom
import { createEvent, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installDialog } from '../dialog';

const mocks = vi.hoisted(() => ({
  status: vi.fn(), schedule: vi.fn(), update: vi.fn(), create: vi.fn(), weeks: vi.fn(), refresh: vi.fn(), params: new URLSearchParams(),
}));
vi.mock('@/features/appointments/actions', () => ({ updateAppointmentStatusAction: mocks.status, updateAppointmentScheduleAction: mocks.schedule, updateAppointmentAction: mocks.update, createAppointmentAction: mocks.create }));
vi.mock('@/features/calendar/actions', () => ({ loadCalendarWeeksAction: mocks.weeks }));
vi.mock('@/features/clinic/actions', () => ({ getOnsiteDaysAction: vi.fn().mockResolvedValue([]) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh, replace: vi.fn() }), useSearchParams: () => mocks.params }));

import CalendarShell, { type CalendarEvent } from '@/components/calendar/calendar-shell';
import { AppointmentWorkspaceProvider } from '@/features/appointments/components/appointment-workspace';
import { twoWeekRange } from '@/features/calendar/ranges';
import { clinicDate } from '@/lib/clinic-date';

const at = (hour: number) => { const date = new Date(); date.setHours(hour, 0, 0, 0); return date; };
const event = (changes: Partial<CalendarEvent> = {}): CalendarEvent => ({
  id: 'a1', title: 'Ana Souza - Consulta online', rawTitle: null, clientId: 'c1', appointmentTypeId: null, priceValue: 120, priceConfirmed: true, start: at(10), end: at(11),
  status: 'approved', type: 'Consulta online', person: 'Ana Souza', price: 'R$ 120,00', isRemote: true, modalityConfirmed: true, ...changes,
});
const notify = vi.fn();
const client = { id: 'c1', full_name: 'Ana Souza', phone: null, cpf: null, default_remote_price: null, default_onsite_price: null };
const tree = (events: CalendarEvent[], props: Partial<React.ComponentProps<typeof CalendarShell>> = {}) => (
  <AppointmentWorkspaceProvider value={{ clients: [client], appointmentTypes: [], notify }}>
    <CalendarShell locale="pt-BR" initialView="day" initialEvents={events} canManage {...props} />
  </AppointmentWorkspaceProvider>
);
const card = (title = 'Ana Souza - Consulta online') => screen.getByRole('button', { name: new RegExp(`^Detalhes: ${title}`) });

/** Drops the event at the top of the day, 07:00. */
function dragToStart() {
  const column = card().parentElement!;
  const drop = createEvent.drop(column);
  Object.defineProperty(drop, 'dataTransfer', { value: { getData: () => 'a1' } });
  Object.defineProperty(drop, 'clientY', { value: 0 });
  fireEvent(column, drop);
}

installDialog();

describe('CalendarShell', () => {
  beforeEach(() => {
    mocks.params = new URLSearchParams();
    notify.mockReset();
    for (const mock of [mocks.status, mocks.schedule, mocks.update, mocks.create, mocks.refresh, mocks.weeks]) mock.mockReset();
    for (const mock of [mocks.status, mocks.schedule, mocks.update, mocks.create]) mock.mockResolvedValue({ ok: true });
  });

  it('cancels from the details after confirming in the app', async () => {
    render(tree([event({ status: 'pending' })]));
    await userEvent.click(card());
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar atendimento' }));
    expect(mocks.status).not.toHaveBeenCalled();
    const confirm = screen.getByRole('dialog', { name: 'Cancelar este atendimento?' });
    await userEvent.click(within(confirm).getByRole('button', { name: 'Confirmar cancelamento' }));
    expect(mocks.status).toHaveBeenCalledWith('a1', 'cancelled');
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Atendimento cancelado.'));
    expect(mocks.refresh).toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the confirmation open with the reason when cancelling fails', async () => {
    mocks.status.mockResolvedValue({ ok: false, error: 'Já mudou de situação.' });
    render(tree([event()]));
    await userEvent.click(card());
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar atendimento' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Já mudou de situação.');
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it('edits from the details with the stored values', async () => {
    render(tree([event()]));
    await userEvent.click(card());
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getByRole('combobox', { name: /Cliente/ })).toHaveValue('Ana Souza');
    expect(screen.getByRole('textbox', { name: /Título/ })).toHaveValue('');
    await userEvent.type(screen.getByRole('textbox', { name: /Observações/ }), 'Trazer exame');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Alterações salvas.'));
    expect(mocks.update).toHaveBeenCalledWith({ id: 'a1', notes: 'Trazer exame' });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it('creates at the clicked time', async () => {
    render(tree([event()]));
    await userEvent.click(screen.getByTitle('Novo atendimento às 14:30'));
    await userEvent.type(screen.getByRole('combobox', { name: /Cliente/ }), 'Pessoa Nova');
    await userEvent.type(screen.getByRole('textbox', { name: /Valor/ }), '120');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^(Criar|Salvar|Agendar)/ }));
    const start = at(14); start.setMinutes(30);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ startDateTime: start.toISOString() })));
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Atendimento criado.'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('fills only the day from the month view and never saves without a time', async () => {
    mocks.params = new URLSearchParams('view=month');
    render(tree([event()]));
    const today = new Date();
    const label = `Novo atendimento em ${today.getDate()} de ${today.toLocaleDateString('pt-BR', { month: 'long' })}`;
    await userEvent.click(screen.getByRole('button', { name: label }));
    const field = screen.getByRole<HTMLInputElement>('textbox', { name: /Data e hora/ });
    expect(field.value.trim()).toBe(today.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' }));
    expect(screen.getByText('Falta escolher o horário.')).toBeInTheDocument();
    expect(field.validationMessage).toBe('Informe também o horário.');
    expect(screen.queryByText('Informe também o horário.')).not.toBeInTheDocument();
    expect(mocks.create).not.toHaveBeenCalled();
    await userEvent.click(field);
    await userEvent.click(screen.getByRole('option', { name: '09:00' }));
    await userEvent.type(screen.getByRole('combobox', { name: /Cliente/ }), 'Pessoa Nova');
    await userEvent.type(screen.getByRole('textbox', { name: /Valor/ }), '120');
    await userEvent.click(screen.getByRole('button', { name: 'Criar atendimento' }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ startDateTime: at(9).toISOString() })));
  });

  it('does not offer creation to clients', () => {
    render(tree([event()], { canManage: false }));
    expect(screen.queryByTitle(/Novo atendimento/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Novo atendimento/ })).not.toBeInTheDocument();
  });

  it('offers neither to clients', async () => {
    render(tree([event()], { canManage: false }));
    await userEvent.click(card());
    expect(screen.getByRole('dialog', { name: 'Ana Souza - Consulta online' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar atendimento' })).not.toBeInTheDocument();
  });

  it('hides cancelled and rejected appointments until that status is chosen', async () => {
    render(tree([event(), event({ id: 'a2', title: 'Bia', status: 'cancelled' }), event({ id: 'a3', title: 'Caio', status: 'rejected' })]));
    expect(screen.queryByText('Bia')).not.toBeInTheDocument();
    expect(screen.queryByText('Caio')).not.toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Filtrar por status' }), 'cancelled');
    expect(card('Bia')).toHaveAttribute('draggable', 'false');
    expect(screen.queryByText('Ana Souza - Consulta online')).not.toBeInTheDocument();
  });

  it('shows who holds the time after a failed drag, until dismissed', async () => {
    mocks.schedule.mockResolvedValue({ ok: false, error: 'Horário já ocupado: Maria Silva' });
    render(tree([event()]));
    const top = card().style.top;
    dragToStart();
    expect(await screen.findByRole('alert')).toHaveTextContent('Horário já ocupado: Maria Silva');
    expect(mocks.schedule).toHaveBeenCalledWith({ id: 'a1', startDateTime: at(7).toISOString(), duration: 60 });
    expect(card().style.top).toBe(top);
    await userEvent.click(screen.getByRole('button', { name: 'Dispensar aviso' }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('drops the old conflict notice once the appointment is cancelled', async () => {
    mocks.schedule.mockResolvedValue({ ok: false, error: 'Horário já ocupado: Maria Silva' });
    render(tree([event()]));
    dragToStart();
    await screen.findByRole('alert');
    await userEvent.click(card());
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar atendimento' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar cancelamento' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('keeps an open edit when an earlier drag finishes saving', async () => {
    let finishDrag = (result: { ok: true }) => { void result; };
    mocks.schedule.mockReturnValue(new Promise((resolve) => { finishDrag = resolve; }));
    render(tree([event()]));
    dragToStart();
    await userEvent.click(card());
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }));
    await userEvent.type(screen.getByRole('textbox', { name: /Título/ }), 'Retorno');
    finishDrag({ ok: true });
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Horário alterado.'));
    expect(screen.getByRole('textbox', { name: /Título/ })).toHaveValue('Retorno');
  });

  it('reloads the continuous view when refreshed data arrives', async () => {
    mocks.params = new URLSearchParams('view=continuous');
    const range = twoWeekRange(clinicDate());
    const page = { ...range, events: [event()], blocks: [] };
    mocks.weeks.mockResolvedValue({ ...page, events: [event({ status: 'cancelled' })] });
    const { rerender } = render(tree(page.events, { initialView: 'continuous', initialContinuousPage: page }));
    expect(card()).toBeInTheDocument();
    expect(mocks.weeks).not.toHaveBeenCalled();
    rerender(tree([event({ status: 'cancelled' })], { initialView: 'continuous', initialContinuousPage: page }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Detalhes:/ })).not.toBeInTheDocument());
    expect(mocks.weeks).toHaveBeenCalledWith(range.startDate);
  });
});
