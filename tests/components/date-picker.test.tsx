// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DatePicker, type DatePickerProps } from '@/components/ui/date-picker';
import { TIME_SLOTS, addDays, addMonths, editableText, friendlyText, maskDateText, monthWeeks, parseDateText } from '@/components/ui/date-text';
import { Dialog } from '@/components/ui/dialog';

const today = '2027-03-10';
// jsdom has no dialog methods.
HTMLDialogElement.prototype.close ??= function close() { this.removeAttribute('open'); };
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-10T15:00:00Z') }); });
afterEach(() => { vi.useRealTimers(); });

function Controlled({ initial = '', onChange, ...props }: Partial<DatePickerProps> & { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <>
    <DatePicker mode="date" locale="pt-BR" label="Data" {...props} value={value} onChange={(next) => { setValue(next); onChange?.(next); }} />
    <output>{value}</output><button type="button" onClick={() => setValue('')}>Zerar</button>
  </>;
}
const field = () => screen.getByLabelText<HTMLInputElement>(/^Data/);
const openCalendar = () => userEvent.click(screen.getByRole('button', { name: /Abrir calendário/ }));
const value = () => screen.getByRole('status').textContent;

describe('date text', () => {
  it('calculates without time zone drift', () => {
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
    expect(addMonths('2028-02-29', -12)).toBe('2027-02-28');
  });

  it('starts weeks on Monday', () => {
    expect(monthWeeks('2027-03-10')[0]).toEqual(['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06', '2027-03-07']);
    expect(monthWeeks('2027-08-10')[0].slice(5)).toEqual([null, '2027-08-01']);
  });

  it('masks digits while typing', () => {
    expect(maskDateText('15031990', 'date', 'pt-BR')).toBe('15/03/1990');
    expect(maskDateText('1/3/1990', 'date', 'pt-BR')).toBe('01/03/1990');
    expect(maskDateText('150320271430', 'datetime', 'pt-BR')).toBe('15/03/2027 14:30');
    expect(maskDateText('2027-03-15T14:30', 'datetime', 'en-US')).toBe('03/15/2027 14:30');
  });

  it('reads typed dates strictly and shortcuts only at the end', () => {
    const options = { mode: 'date', locale: 'pt-BR', today } as const;
    expect(parseDateText('15/03/1990', options).value).toBe('1990-03-15');
    expect(parseDateText('03/15/1990', { ...options, locale: 'en-US' }).value).toBe('1990-03-15');
    expect(parseDateText('31/02/1990', options).problem).toBe('invalid');
    expect(parseDateText('15/03/90', options).problem).toBe('invalid');
    expect(parseDateText('15/03/90', { ...options, final: true }).value).toBe('1990-03-15');
    expect(parseDateText('15/03/27', { ...options, max: today, final: true }).value).toBe('');
    expect(parseDateText('15/03/2027', { ...options, max: today }).problem).toBe('max');
    expect(parseDateText('15/03/2027 14:3', { ...options, mode: 'datetime' }).problem).toBe('time');
    expect(parseDateText('15/03/2027 9', { ...options, mode: 'datetime', final: true }).value).toBe('2027-03-15T09:00');
    expect(parseDateText('15/03/2027 25:00', { ...options, mode: 'datetime' }).problem).toBe('invalid');
  });

  it('writes friendly and editable text', () => {
    expect(friendlyText('2027-03-15', 'pt-BR')).toBe('15 de mar. de 2027');
    expect(friendlyText('2027-03-15T14:30', 'pt-BR')).toBe('seg., 15/03/2027, 14:30');
    expect(editableText('2027-03-15T14:30', 'en-US')).toBe('03/15/2027 14:30');
    expect([TIME_SLOTS[0], TIME_SLOTS.at(-1)]).toEqual(['07:00', '21:00']);
  });
});

describe('DatePicker', () => {
  it('accepts a typed birth date and shows it in a friendly format', async () => {
    render(<Controlled max={today} />);
    await userEvent.type(field(), '15031990');
    expect(field()).toHaveValue('15/03/1990');
    expect(value()).toBe('1990-03-15');
    await userEvent.tab();
    expect(field()).toHaveValue('15 de mar. de 1990');
  });

  it('replaces unfinished text when everything is selected', async () => {
    render(<Controlled mode="datetime" />);
    await userEvent.type(field(), '2003');
    field().select();
    await userEvent.keyboard('200320271417');
    expect(value()).toBe('2027-03-20T14:17');
  });

  it('explains an invalid date and emits nothing', async () => {
    render(<Controlled />);
    await userEvent.type(field(), '31021990');
    await userEvent.click(document.body);
    expect(value()).toBe('');
    expect(screen.getByRole('alert')).toHaveTextContent('Data inválida. Use dd/mm/aaaa.');
    expect(field().validity.valid).toBe(false);
  });

  it('picks a day and returns focus to the calendar button', async () => {
    render(<Controlled initial="2027-03-10" />);
    await openCalendar();
    expect(screen.getByRole('button', { name: /10 de março de 2027/ })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: /15 de março de 2027/ }));
    expect(value()).toBe('2027-03-15');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Abrir calendário/ })).toHaveFocus();
  });

  it('jumps to a birth year and month', async () => {
    render(<Controlled max={today} />);
    await openCalendar();
    await userEvent.selectOptions(screen.getByLabelText('Ano'), '1930');
    await userEvent.selectOptions(screen.getByLabelText('Mês'), 'Fevereiro');
    await userEvent.click(screen.getByRole('button', { name: /28 de fevereiro de 1930/ }));
    expect(value()).toBe('1930-02-28');
  });

  it('supports the keyboard', async () => {
    render(<Controlled initial="2027-03-10" />);
    await openCalendar();
    const focus = async (keys: string, name: RegExp) => { await userEvent.keyboard(keys); expect(screen.getByRole('button', { name })).toHaveFocus(); };
    await focus('{ArrowRight}', /11 de março/);
    await focus('{ArrowDown}', /18 de março/);
    await focus('{Home}', /15 de março/);
    await focus('{End}', /21 de março/);
    await focus('{PageDown}', /21 de abril/);
    await focus('{PageUp}{PageUp}', /21 de fevereiro/);
    await userEvent.keyboard('{Enter}');
    expect(value()).toBe('2027-02-21');
  });

  it('sends digits typed over the calendar to the text field', async () => {
    render(<Controlled initial="2027-03-10" />);
    await openCalendar();
    await userEvent.keyboard('01021985');
    expect(value()).toBe('1985-02-01');
  });

  it('offers today and clear, but no clear when required', async () => {
    const { unmount } = render(<Controlled initial="2027-01-01" />);
    await openCalendar();
    await userEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(value()).toBe(today);
    await openCalendar();
    await userEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(value()).toBe('');
    unmount();
    render(<Controlled initial="2027-01-01" required />);
    await openCalendar();
    expect(screen.queryByRole('button', { name: 'Limpar' })).not.toBeInTheDocument();
  });

  it('disables days outside the limits', async () => {
    render(<Controlled min="2027-03-08" max="2027-03-12" />);
    await openCalendar();
    expect(screen.getByRole('button', { name: /, 7 de março/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Próximo mês' })).toBeDisabled();
    await userEvent.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: /12 de março/ })).toHaveFocus();
  });

  it('asks for the time before producing a datetime', async () => {
    render(<Controlled mode="datetime" required />);
    await openCalendar();
    await userEvent.click(screen.getByRole('button', { name: /15 de março/ }));
    expect(value()).toBe('');
    expect(field().validationMessage).toBe('Informe também o horário.');
    await userEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: '14:30' }));
    expect(value()).toBe('2027-03-15T14:30');
    expect(field()).toHaveValue('seg., 15/03/2027, 14:30');
    expect(field().validity.valid).toBe(true);
  });

  it('keeps a time chosen before the day and accepts exact times', async () => {
    render(<Controlled mode="datetime" />);
    await openCalendar();
    await userEvent.click(screen.getByRole('option', { name: '08:00' }));
    await userEvent.click(screen.getByRole('button', { name: /15 de março/ }));
    expect(value()).toBe('2027-03-15T08:00');
    await userEvent.clear(field());
    await userEvent.type(field(), '160320271417');
    expect(value()).toBe('2027-03-16T14:17');
  });

  it('closes only the calendar on Escape and backdrop presses inside a dialog', async () => {
    const onClose = vi.fn();
    render(<Dialog open onClose={onClose} title="Cliente" titleId="t" closeLabel="Fechar"><Controlled /></Dialog>);
    const dialog = screen.getByRole<HTMLDialogElement>('dialog', { name: 'Cliente' });
    const calendar = () => screen.queryByRole('dialog', { name: /Calendário/ });
    await openCalendar();
    expect(calendar()).toBeInTheDocument();
    const cancel = new Event('cancel', { cancelable: true });
    await userEvent.keyboard('{Escape}');
    expect(calendar()).not.toBeInTheDocument();
    await openCalendar();
    act(() => { dialog.dispatchEvent(cancel); });
    expect(cancel.defaultPrevented).toBe(true);
    expect(calendar()).not.toBeInTheDocument();
    await openCalendar();
    await userEvent.click(dialog);
    expect(calendar()).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(dialog);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('submits through the form, blocks when empty and never submits from the calendar', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); return new FormData(event.currentTarget).get('from'); });
    render(<form onSubmit={onSubmit}><DatePicker mode="date" locale="pt-BR" label="Data" name="from" required /><button>Salvar</button></form>);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.type(field(), '15/3/90{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSubmit).toHaveReturnedWith('1990-03-15');
  });

  it('is disabled by a disabled fieldset and follows external changes', async () => {
    const { unmount } = render(<fieldset disabled><Controlled /></fieldset>);
    expect(field()).toBeDisabled();
    await openCalendar();
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();
    unmount();
    render(<Controlled initial="2027-03-10" />);
    await userEvent.click(screen.getByRole('button', { name: 'Zerar' }));
    expect(field()).toHaveValue('');
  });
});
