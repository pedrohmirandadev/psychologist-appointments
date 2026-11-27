// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
const signIn = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/lib/supabase/client', () => ({ createSupabaseBrowserClient: () => ({ auth: { signInWithPassword: signIn } }) }));

import { LoginForm, loginErrorMessage } from '@/features/auth/components/login-form';

async function fillAndSubmit() {
  await userEvent.type(screen.getByLabelText('E-mail'), '  pessoa@exemplo.test ');
  await userEvent.type(screen.getByLabelText('Senha'), 'senha-segura');
  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
}

describe('LoginForm', () => {
  beforeEach(() => { signIn.mockReset(); router.replace.mockReset(); router.refresh.mockReset(); });

  it('signs in with a trimmed email and opens the dashboard', async () => {
    signIn.mockResolvedValue({ error: null });
    render(<LoginForm locale="pt-BR" />);
    await fillAndSubmit();
    expect(signIn).toHaveBeenCalledWith({ email: 'pessoa@exemplo.test', password: 'senha-segura' });
    expect(router.replace).toHaveBeenCalledWith('/dashboard');
  });

  it('explains a wrong password without leaving the page', async () => {
    signIn.mockResolvedValue({ error: new Error('Invalid login credentials') });
    render(<LoginForm locale="pt-BR" />);
    await fillAndSubmit();
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos');
    expect(router.replace).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
  });

  it('can reveal the password', async () => {
    render(<LoginForm locale="en-US" />);
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
  });

  it('distinguishes connection failures from bad credentials', () => {
    expect(loginErrorMessage('TypeError: Failed to fetch', false)).toMatch(/Could not reach the server/);
    expect(loginErrorMessage('Invalid login credentials', true)).toMatch(/E-mail ou senha incorretos/);
  });
});
