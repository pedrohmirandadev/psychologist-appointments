'use client';

import { Menu, Plus } from 'lucide-react';
import { BrandMark } from '@/components/brand-logo';
import { Button } from '@/components/ui/button';
import { LanguageToggle } from '@/components/theme/language-toggle';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import type { Locale } from '@/lib/i18n';

export function Topbar({ locale, section, page, canCreate, onOpenMenu, onCreate }: {
  locale: Locale; section?: string; page?: string; canCreate: boolean; onOpenMenu: () => void; onCreate: () => void;
}) {
  const pt = locale === 'pt-BR';
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-background/85 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/75 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" onClick={onOpenMenu} aria-label={pt ? 'Abrir navegação' : 'Open navigation'} className="-ml-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-foreground hover:bg-sunken xl:hidden">
          <Menu className="h-5 w-5" strokeWidth={1.8} />
        </button>
        <BrandMark size={28} className="xl:hidden" />
        <nav aria-label={pt ? 'Localização' : 'Breadcrumb'} className="min-w-0">
          <ol className="flex min-w-0 items-center gap-1.5 text-sm">
            {section && <li className="hidden shrink-0 text-muted sm:block">{section}</li>}
            {section && page && <li aria-hidden="true" className="hidden text-line-strong sm:block">/</li>}
            {page && <li aria-current="page" className="truncate font-semibold text-foreground">{page}</li>}
          </ol>
        </nav>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <LanguageToggle locale={locale} />
        <ThemeToggle locale={locale} />
        {canCreate && (
          <>
            <span aria-hidden="true" className="mx-1.5 hidden h-5 w-px bg-line sm:block" />
            <Button size="sm" type="button" onClick={onCreate}>
              <Plus />
              <span className="hidden sm:inline">{pt ? 'Novo atendimento' : 'New appointment'}</span>
              <span className="sm:hidden">{pt ? 'Novo' : 'New'}</span>
            </Button>
          </>
        )}
      </div>
    </header>
  );
}
