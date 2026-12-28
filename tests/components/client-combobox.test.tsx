// @vitest-environment jsdom
import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ClientCombobox } from '@/features/clients/components/client-combobox';

const option = (id: string, full_name: string) => ({ id, full_name, phone: null, cpf: null, default_remote_price: null, default_onsite_price: null });
const clients = [option('1', 'João Silva'), option('2', 'Maria João'), ...Array.from({ length: 30 }, (_, index) => option(`p${index}`, `Paciente ${index}`))];

function Harness({ allowCreate, onPick = () => {} }: { allowCreate?: boolean; onPick?: (value: { id: string; name: string }) => void }) {
  const [value, setValue] = useState({ id: '', name: '' });
  return <ClientCombobox locale="pt-BR" clients={clients} allowCreate={allowCreate} value={value} onChange={(next) => { setValue(next); onPick(next); }} />;
}
const names = () => screen.getAllByRole('option').map((item) => item.textContent);

describe('ClientCombobox', () => {
  it('ignores accents and offers to create only a name that does not exist', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByRole('combobox'), 'joao');
    expect(names()).toEqual([expect.stringContaining('João Silva'), expect.stringContaining('Maria João'), expect.stringContaining('Usar “joao”')]);
    await userEvent.type(screen.getByRole('combobox'), ' silva');
    expect(names()).toEqual([expect.stringContaining('João Silva')]);
  });

  it('shows every match and scrolls the keyboard option into view', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    await userEvent.type(screen.getByRole('combobox'), 'paciente');
    expect(names()).toHaveLength(31);
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(scroll).toHaveBeenCalledTimes(2);
    await userEvent.keyboard('{Enter}');
    expect(onPick).toHaveBeenLastCalledWith({ id: 'p1', name: 'Paciente 1' });
  });

  it('selects the accented record when the plain name is typed and left', async () => {
    const onPick = vi.fn();
    render(<Harness onPick={onPick} />);
    await userEvent.type(screen.getByRole('combobox'), 'joao silva');
    await userEvent.tab();
    expect(onPick).toHaveBeenLastCalledWith({ id: '1', name: 'João Silva' });
  });

  it('never offers a new client when creation is off', async () => {
    render(<Harness allowCreate={false} />);
    await userEvent.type(screen.getByRole('combobox'), 'Pessoa nova');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(screen.getByText('Nenhum cliente encontrado.')).toBeInTheDocument();
  });
});
