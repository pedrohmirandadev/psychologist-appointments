import { getRequestLocale } from '@/lib/request-locale';
import type { ClientOption } from '@/features/clients/types';
import { readAll } from '@/lib/read-all';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { AppChrome } from './app-chrome';

export default async function AppShell({ children }: { children: React.ReactNode }) {
  const locale = await getRequestLocale();
  const supabase = await createSupabaseServerClient();
  const [{ data: auth }, { data: appointmentTypes }] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('appointment_types').select('id,name,default_duration,default_price,is_default,is_remote').eq('is_active', true).order('name'),
  ]);
  const { data: profile } = auth.user
    ? await supabase.from('profiles').select('full_name,role').eq('id', auth.user.id).maybeSingle()
    : { data: null };
  const role = profile?.role === 'admin' ? 'admin' : 'client';
  const clients = role === 'admin'
    // A failure must not take every page down; the appointment form says the list is missing.
    ? await readAll<ClientOption>(supabase.from('clients').select('id,full_name,phone,cpf,default_remote_price,default_onsite_price').order('full_name').order('id')).catch(() => null)
    : [];

  return (
    <AppChrome locale={locale} role={role} userName={profile?.full_name || auth.user?.email || ''} appointmentTypes={appointmentTypes ?? []} clients={clients}>
      {children}
    </AppChrome>
  );
}
