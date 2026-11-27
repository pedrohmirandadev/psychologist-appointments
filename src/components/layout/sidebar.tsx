'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { Avatar } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import type { Locale } from '@/lib/i18n';
import { getNavigation, isActiveRoute, type AppRole } from './navigation';

export type SidebarProps = { locale: Locale; role: AppRole; userName: string; onNavigate?: () => void; onSignOut: () => void };

/** Shared navigation body for the desktop sidebar and the mobile sheet. */
export function SidebarContent({ locale, role, userName, onNavigate, onSignOut }: SidebarProps) {
  const pathname = usePathname() ?? '';
  const pt = locale === 'pt-BR';
  const groups = getNavigation(role, locale);
  return (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" onClick={onNavigate} className="rounded-lg px-2 py-1 transition-opacity hover:opacity-85">
        <BrandLogo subtitle={pt ? 'Clínica psicológica' : 'Psychology clinic'} />
      </Link>
      <nav className="mt-7 flex-1 space-y-6 overflow-y-auto pb-4" aria-label={pt ? 'Navegação principal' : 'Main navigation'}>
        {groups.map((group) => (
          <div key={group.id}>
            <p className="px-3 pb-1.5 text-xs font-medium text-muted">{group.label}</p>
            <ul className="space-y-0.5">
              {group.items.map(({ href, icon: Icon, label }) => {
                const active = isActiveRoute(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'group relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                        active ? 'bg-primary/10 text-accent' : 'text-foreground/75 hover:bg-sunken hover:text-foreground',
                      )}
                    >
                      <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-accent' : 'text-muted group-hover:text-foreground')} strokeWidth={1.8} />
                      <span className="truncate">{label}</span>
                      {active && <span aria-hidden="true" className="ml-auto h-1.5 w-1.5 shrink-0 rounded-full bg-sage" />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-3 border-t border-line px-1 pt-4">
        <Avatar name={userName} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{userName}</p>
          <p className="text-xs text-muted">{role === 'admin' ? (pt ? 'Administração' : 'Administrator') : (pt ? 'Cliente' : 'Client')}</p>
        </div>
        <button type="button" onClick={onSignOut} aria-label={pt ? 'Sair da conta' : 'Sign out'} title={pt ? 'Sair da conta' : 'Sign out'} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-sunken hover:text-foreground">
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 border-r border-line bg-surface px-4 pb-4 pt-5 xl:block">
      <SidebarContent {...props} />
    </aside>
  );
}
