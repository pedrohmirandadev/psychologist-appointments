// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pathname = vi.hoisted(() => ({ current: '/dashboard' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));
vi.mock('next/image', () => ({ default: ({ alt }: { alt: string }) => <span data-testid="logo">{alt}</span> }));

import { SidebarContent } from '@/components/layout/sidebar';

describe('SidebarContent', () => {
  beforeEach(() => { pathname.current = '/dashboard'; });

  it('shows only schedule pages to clients', () => {
    render(<SidebarContent locale="pt-BR" role="client" userName="Ana Souza" onSignOut={() => {}} />);
    const nav = screen.getByRole('navigation', { name: 'Navegação principal' });
    expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/dashboard', '/calendar', '/appointments']);
    expect(screen.getByText('Cliente')).toBeInTheDocument();
  });

  it('groups admin pages and marks the current one', () => {
    pathname.current = '/imports/source/123';
    render(<SidebarContent locale="en-US" role="admin" userName="Marina Duarte" onSignOut={() => {}} />);
    expect(screen.getByText('Finance')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Imported agenda' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
  });

  it('signs out from the account area', async () => {
    const onSignOut = vi.fn();
    render(<SidebarContent locale="pt-BR" role="admin" userName="Marina Duarte" onSignOut={onSignOut} />);
    await userEvent.click(screen.getByRole('button', { name: 'Sair da conta' }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });
});
