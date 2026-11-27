// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CalendarDays } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { Button, buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Segmented } from '@/components/ui/segmented';
import { StatStrip } from '@/components/ui/stat-strip';
import { StatusBadge } from '@/components/ui/status-badge';

describe('StatusBadge', () => {
  it('shows a localized label with the matching tone', () => {
    const { rerender } = render(<StatusBadge status="approved" locale="pt-BR" />);
    expect(screen.getByText('Aprovado')).toHaveClass('status-approved');
    rerender(<StatusBadge status="rejected" locale="en-US" />);
    expect(screen.getByText('Rejected')).toHaveClass('status-rejected');
  });
});

describe('Button', () => {
  it('defaults to a submit button with the primary variant', () => {
    render(<Button>Salvar</Button>);
    const button = screen.getByRole('button', { name: 'Salvar' });
    expect(button).toHaveAttribute('type', 'submit');
    expect(button.className).toContain('bg-primary');
  });

  it('exposes variants for links styled as buttons', () => {
    expect(buttonVariants({ variant: 'secondary', size: 'sm' })).toContain('border-line');
    expect(buttonVariants({ variant: 'danger' })).toContain('bg-danger');
  });

  it('does not fire clicks while disabled', async () => {
    const onClick = vi.fn();
    render(<Button type="button" disabled onClick={onClick}>Aprovar</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Aprovar' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Field', () => {
  it('labels its control and announces errors', () => {
    render(<Field label="E-mail" required error="Informe um e-mail válido."><Input type="email" /></Field>);
    expect(screen.getByLabelText(/E-mail/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Informe um e-mail válido.');
  });

  it('shows the hint only when there is no error', () => {
    const { rerender } = render(<Field label="Senha" hint="Mínimo de 6 caracteres."><Input /></Field>);
    expect(screen.getByText('Mínimo de 6 caracteres.')).toBeInTheDocument();
    rerender(<Field label="Senha" hint="Mínimo de 6 caracteres." error="Muito curta."><Input /></Field>);
    expect(screen.queryByText('Mínimo de 6 caracteres.')).not.toBeInTheDocument();
  });
});

describe('Notice', () => {
  it('uses alert for problems and status for confirmations', () => {
    render(<><Notice tone="danger">Falhou</Notice><Notice tone="success">Salvo</Notice></>);
    expect(screen.getByRole('alert')).toHaveTextContent('Falhou');
    expect(screen.getByRole('status')).toHaveTextContent('Salvo');
  });
});

describe('StatStrip', () => {
  it('renders each figure as a term/definition pair', () => {
    render(<StatStrip label="Resumo" items={[{ label: 'Hoje', value: 5, hint: 'sessões' }, { label: 'Pendentes', value: 2 }]} />);
    expect(screen.getByRole('region', { name: 'Resumo' })).toBeInTheDocument();
    expect(screen.getByText('Hoje').tagName).toBe('DT');
    expect(screen.getByText('5').tagName).toBe('DD');
  });
});

describe('PageHeader and EmptyState', () => {
  it('renders a single page heading with actions', () => {
    render(<PageHeader title="Clientes" description="Cadastro simples" actions={<button type="button">Novo cliente</button>} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Clientes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Novo cliente' })).toBeInTheDocument();
  });

  it('turns emptiness into a next step', () => {
    render(<EmptyState icon={CalendarDays} title="Agenda livre" description="Abra o calendário." action={<a href="/calendar">Abrir calendário</a>} />);
    expect(screen.getByText('Agenda livre')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Abrir calendário' })).toHaveAttribute('href', '/calendar');
  });
});

describe('Segmented', () => {
  it('marks the selected option and reports changes', async () => {
    const onChange = vi.fn();
    render(<Segmented label="Formato" value="remote" onChange={onChange} options={[{ value: 'remote', label: 'Online' }, { value: 'onsite', label: 'Presencial' }]} />);
    expect(screen.getByRole('group', { name: 'Formato' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Online' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Presencial' }));
    expect(onChange).toHaveBeenCalledWith('onsite');
  });
});
