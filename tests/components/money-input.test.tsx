// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Field } from '@/components/ui/field';
import { MoneyInput, type MoneyInputProps } from '@/components/ui/money-input';
import { cleanMoneyText, formatMoney, parseMoney } from '@/components/ui/money-text';

function Controlled({ initial = null, onChange, ...props }: MoneyInputProps & { initial?: number | null }) {
  const [value, setValue] = useState<number | null>(initial);
  return <>
    <Field label="Valor"><MoneyInput {...props} value={value} onChange={(next) => { setValue(next); onChange?.(next); }} /></Field>
    <button type="button" onClick={() => setValue(99.9)}>Serviço</button>
  </>;
}
const field = () => screen.getByLabelText<HTMLInputElement>('Valor');

describe('money text', () => {
  it.each([
    ['150', 150], ['150,5', 150.5], ['150,50', 150.5], ['1.234,56', 1234.56], ['R$ 1.234,56', 1234.56], ['R$\u00a01.234,56', 1234.56],
    ['150.50', 150.5], ['1.234', 1234], ['1.234.567', 1234567], ['1,234.56', 1234.56], ['0150', 150], [',5', 0.5], ['0.505', 0.5], ['0', 0],
    ['', null], ['R$ ', null], [',', null], ['abc', null], ['-5', 5], ['10,999', 10.99],
  ])('reads %j as %j', (text, value) => expect(parseMoney(text)).toBe(value));

  it('formats as pt-BR and leaves empty values blank', () => {
    expect(formatMoney(1234.5)).toBe('1.234,50');
    expect(formatMoney(0)).toBe('0,00');
    expect(formatMoney(null)).toBe('');
  });

  it('keeps thousands separators while typing', () => expect(cleanMoneyText('1.234,5')).toBe('1.234,5'));
});

describe('MoneyInput', () => {
  it('replaces an existing zero when typing', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={0} onChange={onChange} />);
    await userEvent.click(field());
    await userEvent.keyboard('150');
    expect(field()).toHaveValue('150');
    expect(onChange).toHaveBeenLastCalledWith(150);
    await userEvent.tab();
    expect(field()).toHaveValue('150,00');
  });

  it('can be cleared and stays empty', async () => {
    const onChange = vi.fn();
    render(<Controlled initial={0} onChange={onChange} />);
    await userEvent.click(field());
    await userEvent.keyboard('{Backspace}');
    expect(onChange).toHaveBeenLastCalledWith(null);
    await userEvent.tab();
    expect(field()).toHaveValue('');
  });

  it('does not reformat while typing and ignores extra decimals', async () => {
    render(<Controlled />);
    await userEvent.type(field(), '1234,567');
    expect(field()).toHaveValue('1234,56');
    await userEvent.tab();
    expect(field()).toHaveValue('1.234,56');
  });

  it('keeps the caret in place when editing the middle', async () => {
    render(<Controlled initial={150} />);
    await userEvent.click(field());
    field().setSelectionRange(1, 1);
    await userEvent.keyboard('a9');
    expect(field()).toHaveValue('1950,00');
    expect(field().selectionStart).toBe(2);
  });

  it('accepts a pasted amount with the currency', async () => {
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);
    await userEvent.click(field());
    await userEvent.paste('R$ 1.234,56');
    expect(onChange).toHaveBeenLastCalledWith(1234.56);
  });

  it('follows external changes when it is not being edited', async () => {
    render(<Controlled initial={0} />);
    await userEvent.click(screen.getByRole('button', { name: 'Serviço' }));
    expect(field()).toHaveValue('99,90');
  });

  it('shows an external change even if the field never lost focus', async () => {
    render(<Controlled />);
    await userEvent.type(field(), '150');
    fireEvent.click(screen.getByRole('button', { name: 'Serviço' }));
    expect(field()).toHaveFocus();
    expect(field()).toHaveValue('99,90');
  });

  it('submits a plain number and blocks empty or excessive amounts', async () => {
    const onSubmit = vi.fn((event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); return new FormData(event.currentTarget).get('price'); });
    render(<form onSubmit={onSubmit}><Field label="Valor"><MoneyInput name="price" required max={2000} /></Field><button>Salvar</button></form>);
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.type(field(), '2000,01');
    expect(field().validationMessage).toBe('O valor máximo é R$ 2.000,00.');
    await userEvent.clear(field());
    await userEvent.type(field(), '1.234,5{Enter}');
    expect(onSubmit).toHaveReturnedWith('1234.5');
  });

  it('is focused by its Field label', async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByText('Valor'));
    expect(field()).toHaveFocus();
    fireEvent.blur(field());
  });
});
