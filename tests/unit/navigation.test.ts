import { describe, expect, it } from 'vitest';
import { findActiveNav, getNavigation, isActiveRoute } from '@/components/layout/navigation';

describe('navigation', () => {
  it('limits clients to their own schedule', () => {
    const groups = getNavigation('client', 'pt-BR');
    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((item) => item.href)).toEqual(['/dashboard', '/calendar', '/appointments']);
  });

  it('gives administrators every page exactly once, grouped by job', () => {
    const groups = getNavigation('admin', 'en-US');
    expect(groups.map((group) => group.label)).toEqual(['Schedule', 'People', 'Finance', 'Clinic']);
    const hrefs = groups.flatMap((group) => group.items.map((item) => item.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs).toEqual(expect.arrayContaining(['/clients', '/users', '/billing', '/reports', '/availability', '/settings', '/imports', '/birthdays']));
  });

  it('localizes labels', () => {
    expect(getNavigation('admin', 'pt-BR')[2].items[0].label).toBe('Fechamentos e notas');
    expect(getNavigation('admin', 'en-US')[2].items[0].label).toBe('Closings and invoices');
  });

  it('matches exact and nested routes but not lookalike prefixes', () => {
    expect(isActiveRoute('/imports', '/imports')).toBe(true);
    expect(isActiveRoute('/imports/source/abc', '/imports')).toBe(true);
    expect(isActiveRoute('/clients-archive', '/clients')).toBe(false);
    expect(isActiveRoute('/dashboard', '/calendar')).toBe(false);
  });

  it('finds the active group and item for the breadcrumb', () => {
    const active = findActiveNav(getNavigation('admin', 'pt-BR'), '/reports');
    expect(active?.group.label).toBe('Financeiro');
    expect(active?.item.label).toBe('Relatórios');
    expect(findActiveNav(getNavigation('client', 'pt-BR'), '/reports')).toBeNull();
  });
});
