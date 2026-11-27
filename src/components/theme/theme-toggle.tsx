'use client';

import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/i18n';
import { setTheme, useTheme } from './use-theme';

export function ThemeToggle({ locale, className }: { locale: Locale; className?: string }) {
  const theme = useTheme();
  const pt = locale === 'pt-BR';
  const label = theme === 'dark' ? (pt ? 'Usar tema claro' : 'Use light theme') : (pt ? 'Usar tema escuro' : 'Use dark theme');
  return (
    <button
      type="button"
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      aria-label={label}
      title={label}
      className={cn('grid h-9 w-9 place-items-center rounded-lg text-muted transition-colors hover:bg-sunken hover:text-foreground', className)}
    >
      {theme === 'dark' ? <Sun className="h-[18px] w-[18px]" strokeWidth={1.8} /> : <Moon className="h-[18px] w-[18px]" strokeWidth={1.8} />}
    </button>
  );
}
