'use client';

import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/i18n';

export const LOCALE_COOKIE = 'locale';

export function persistLocale(next: Locale) {
  window.localStorage.setItem(LOCALE_COOKIE, next);
  document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
}

export function LanguageToggle({ locale = 'pt-BR', className }: { locale?: Locale; className?: string }) {
  const next: Locale = locale === 'pt-BR' ? 'en-US' : 'pt-BR';
  function toggle() {
    persistLocale(next);
    window.location.reload();
  }
  return (
    <button
      type="button"
      onClick={toggle}
      lang={next}
      aria-label={locale === 'pt-BR' ? 'Switch to English' : 'Mudar para português'}
      title={locale === 'pt-BR' ? 'Switch to English' : 'Mudar para português'}
      className={cn('inline-flex h-9 items-center rounded-lg px-2.5 text-xs font-semibold tracking-wide text-muted transition-colors hover:bg-sunken hover:text-foreground', className)}
    >
      {locale === 'pt-BR' ? 'PT' : 'EN'}
    </button>
  );
}
