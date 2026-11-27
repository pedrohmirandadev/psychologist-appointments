// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { THEME_BOOT_SCRIPT, THEME_STORAGE_KEY } from '@/components/theme/theme-script';
import { ThemeToggle } from '@/components/theme/theme-toggle';

function runBootScript() {
  new Function(THEME_BOOT_SCRIPT)();
}

function mockSystemDark(dark: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: dark && query.includes('dark'), media: query, addEventListener() {}, removeEventListener() {} }));
}

afterEach(() => {
  document.documentElement.className = '';
  document.documentElement.removeAttribute('style');
  localStorage.clear();
  document.cookie = `${THEME_STORAGE_KEY}=; max-age=0; path=/`;
  vi.unstubAllGlobals();
});

describe('theme boot script', () => {
  it('follows the operating system when nothing is saved', () => {
    mockSystemDark(true);
    runBootScript();
    expect(document.documentElement).toHaveClass('dark');
    mockSystemDark(false);
    runBootScript();
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('prefers the saved choice over the system preference', () => {
    mockSystemDark(true);
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    runBootScript();
    expect(document.documentElement).not.toHaveClass('dark');
    document.cookie = `${THEME_STORAGE_KEY}=dark; path=/`;
    mockSystemDark(false);
    runBootScript();
    expect(document.documentElement).toHaveClass('dark');
  });
});

describe('ThemeToggle', () => {
  it('switches theme, persists it, and updates its own label', async () => {
    render(<ThemeToggle locale="pt-BR" />);
    await userEvent.click(screen.getByRole('button', { name: 'Usar tema escuro' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.cookie).toContain(`${THEME_STORAGE_KEY}=dark`);
    await userEvent.click(screen.getByRole('button', { name: 'Usar tema claro' }));
    expect(document.documentElement).not.toHaveClass('dark');
  });
});
