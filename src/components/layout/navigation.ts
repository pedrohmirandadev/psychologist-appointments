import { Cake, CalendarClock, CalendarDays, ChartLine, ClipboardList, FileSpreadsheet, LayoutDashboard, ReceiptText, Settings2, ShieldCheck, UsersRound, type LucideIcon } from 'lucide-react';
import type { Locale } from '@/lib/i18n';

export type AppRole = 'admin' | 'client';
export type AppRoute = '/dashboard' | '/calendar' | '/appointments' | '/availability' | '/clients' | '/users' | '/reports' | '/settings' | '/imports' | '/billing' | '/birthdays';
export type NavItem = { href: AppRoute; label: string; icon: LucideIcon };
export type NavGroup = { id: 'schedule' | 'people' | 'finance' | 'clinic'; label: string; items: NavItem[] };

const t = (locale: Locale, pt: string, en: string) => (locale === 'pt-BR' ? pt : en);

/** Navigation grouped by the job each page does. Clients only see their own schedule. */
export function getNavigation(role: AppRole, locale: Locale): NavGroup[] {
  const schedule: NavGroup = {
    id: 'schedule',
    label: t(locale, 'Agenda', 'Schedule'),
    items: [
      { href: '/dashboard', icon: LayoutDashboard, label: t(locale, 'Visão geral', 'Overview') },
      { href: '/calendar', icon: CalendarDays, label: t(locale, 'Calendário', 'Calendar') },
      { href: '/appointments', icon: ClipboardList, label: t(locale, 'Agendamentos', 'Appointments') },
    ],
  };
  if (role !== 'admin') return [schedule];
  return [
    schedule,
    {
      id: 'people',
      label: t(locale, 'Pessoas', 'People'),
      items: [
        { href: '/clients', icon: UsersRound, label: t(locale, 'Clientes', 'Clients') },
        { href: '/birthdays', icon: Cake, label: t(locale, 'Aniversários', 'Birthdays') },
        { href: '/users', icon: ShieldCheck, label: t(locale, 'Contas de acesso', 'Access accounts') },
      ],
    },
    {
      id: 'finance',
      label: t(locale, 'Financeiro', 'Finance'),
      items: [
        { href: '/billing', icon: ReceiptText, label: t(locale, 'Fechamentos e notas', 'Closings and invoices') },
        { href: '/reports', icon: ChartLine, label: t(locale, 'Relatórios', 'Reports') },
      ],
    },
    {
      id: 'clinic',
      label: t(locale, 'Clínica', 'Clinic'),
      items: [
        { href: '/availability', icon: CalendarClock, label: t(locale, 'Disponibilidade', 'Availability') },
        { href: '/settings', icon: Settings2, label: t(locale, 'Serviços e valores', 'Services and prices') },
        { href: '/imports', icon: FileSpreadsheet, label: t(locale, 'Agenda importada', 'Imported agenda') },
      ],
    },
  ];
}

/** Exact match, or a nested page under the item (e.g. /imports/source/1 → /imports). */
export function isActiveRoute(pathname: string, href: AppRoute) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function findActiveNav(groups: NavGroup[], pathname: string) {
  for (const group of groups) {
    const item = group.items.find((entry) => isActiveRoute(pathname, entry.href));
    if (item) return { group, item };
  }
  return null;
}
