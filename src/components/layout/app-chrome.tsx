'use client';

import { useCallback, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Toast } from '@/components/ui/toast';
import { AppointmentFormDialog } from '@/features/appointments/components/appointment-form-dialog';
import { AppointmentWorkspaceProvider } from '@/features/appointments/components/appointment-workspace';
import type { AppointmentTypeOption } from '@/features/appointments/form';
import type { ClientOption } from '@/features/clients/types';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { Locale } from '@/lib/i18n';
import { findActiveNav, getNavigation, type AppRole } from './navigation';
import { MobileNav } from './mobile-nav';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

export function AppChrome({ locale, role, userName, appointmentTypes, clients, children }: {
  locale: Locale; role: AppRole; userName: string; appointmentTypes: AppointmentTypeOption[]; clients: ClientOption[] | null; children: React.ReactNode;
}) {
  const pathname = usePathname() ?? '';
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState('');
  const workspace = useMemo(() => ({ clients, appointmentTypes, notify: setToast }), [clients, appointmentTypes]);
  const active = findActiveNav(getNavigation(role, locale), pathname);
  const dismissToast = useCallback(() => setToast(''), []);

  async function signOut() {
    await createSupabaseBrowserClient().auth.signOut();
    router.replace('/login');
    router.refresh();
  }

  const shared = { locale, role, userName, onSignOut: signOut };
  return (
    <div className="min-h-screen xl:flex">
      <Sidebar {...shared} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar locale={locale} section={active?.group.label} page={active?.item.label} canCreate={role === 'admin'} onOpenMenu={() => setMenuOpen(true)} onCreate={() => setCreateOpen(true)} />
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1600px] flex-1 px-4 pb-12 pt-6 focus:outline-none sm:px-6 lg:px-8 lg:pt-8">
          <AppointmentWorkspaceProvider value={workspace}>{children}</AppointmentWorkspaceProvider>
        </main>
      </div>
      <MobileNav {...shared} open={menuOpen} onClose={() => setMenuOpen(false)} />
      {createOpen && (
        <AppointmentFormDialog
          locale={locale}
          appointmentTypes={appointmentTypes}
          clients={clients}
          onClose={() => setCreateOpen(false)}
          onSaved={() => {
            setCreateOpen(false);
            setToast(locale === 'pt-BR' ? 'Atendimento criado.' : 'Appointment created.');
            router.refresh();
          }}
        />
      )}
      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </div>
  );
}
