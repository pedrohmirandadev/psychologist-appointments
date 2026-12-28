import type { Metadata } from 'next';
import { Layers } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { AppointmentTypeForm } from '@/features/appointments/components/appointment-type-form';
import { AppointmentTypeList } from '@/features/appointments/components/appointment-type-list';
import { requireAdminPage } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';

export const metadata: Metadata = { title: 'Serviços e valores' };

export default async function SettingsPage() {
  const locale = await getRequestLocale();
  const { supabase } = await requireAdminPage();
  const { data: types, error } = await supabase.from('appointment_types').select('id,name,description,default_duration,default_price,color,is_active,is_default,is_remote').order('is_default', { ascending: false }).order('name');
  const pt = locale === 'pt-BR';
  return (
    <div className="space-y-8">
      <PageHeader title={pt ? 'Serviços e valores' : 'Services and prices'} description={pt ? 'Os serviços oferecidos pela clínica, com duração e valor padrão usados ao agendar.' : 'The services the clinic offers, with the default duration and price used when scheduling.'} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <Card>
          <CardHeader><CardTitle>{pt ? 'Serviços' : 'Services'}</CardTitle><span className="text-sm tabular-nums text-muted">{types?.length ?? 0}</span></CardHeader>
          <CardContent className={types?.length ? 'p-0' : undefined}>
            {error && <Notice tone="warning">{pt ? 'Não foi possível carregar os serviços. Verifique as migrações do banco.' : 'Could not load services. Check the database migrations.'}</Notice>}
            {/* Stays mounted when the last service is removed, so its confirmation is still shown. */}
            {types && <AppointmentTypeList services={types} locale={locale} />}
            {!error && !types?.length && <EmptyState compact icon={Layers} title={pt ? 'Nenhum serviço cadastrado' : 'No services yet'} description={pt ? 'Adicione o primeiro serviço ao lado.' : 'Add the first service using the form.'} />}
          </CardContent>
        </Card>
        <Card className="xl:sticky xl:top-20">
          <CardHeader><div><CardTitle>{pt ? 'Adicionar serviço' : 'Add a service'}</CardTitle><CardDescription>{pt ? 'Clientes veem o nome e a duração ao pedir um horário.' : 'Clients see the name and duration when requesting a time.'}</CardDescription></div></CardHeader>
          <CardContent><AppointmentTypeForm locale={locale} /></CardContent>
        </Card>
      </div>
    </div>
  );
}
