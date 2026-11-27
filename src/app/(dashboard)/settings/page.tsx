import type { Metadata } from 'next';
import { Clock3, Layers } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Tag } from '@/components/ui/status-badge';
import { AppointmentTypeForm } from '@/features/appointments/components/appointment-type-form';
import { requireAdminPage } from '@/lib/auth';
import { formatCurrency } from '@/lib/format';
import { getRequestLocale } from '@/lib/request-locale';

export const metadata: Metadata = { title: 'Serviços e valores' };

export default async function SettingsPage() {
  const locale = await getRequestLocale();
  const { supabase } = await requireAdminPage();
  const { data: types, error } = await supabase.from('appointment_types').select('id,name,description,default_duration,default_price,color,is_active').order('created_at', { ascending: false });
  const pt = locale === 'pt-BR';
  return (
    <div className="space-y-8">
      <PageHeader title={pt ? 'Serviços e valores' : 'Services and prices'} description={pt ? 'Os serviços oferecidos pela clínica, com duração e valor padrão usados ao agendar.' : 'The services the clinic offers, with the default duration and price used when scheduling.'} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <Card>
          <CardHeader><CardTitle>{pt ? 'Serviços' : 'Services'}</CardTitle><span className="text-sm tabular-nums text-muted">{types?.length ?? 0}</span></CardHeader>
          <CardContent className={types?.length ? 'p-0' : undefined}>
            {error && <Notice tone="warning">{pt ? 'Não foi possível carregar os serviços. Verifique a migração inicial.' : 'Could not load services. Check the initial migration.'}</Notice>}
            {types?.length ? (
              <ul className="divide-y divide-line">
                {types.map((type) => (
                  <li key={type.id} className="flex items-start gap-4 px-5 py-4">
                    <span aria-hidden="true" className="mt-1.5 h-3 w-3 shrink-0 rounded-full ring-4 ring-raised" style={{ backgroundColor: type.color }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">{type.name}</p>
                        {!type.is_active && <Tag>{pt ? 'Inativo' : 'Inactive'}</Tag>}
                      </div>
                      {type.description && <p className="mt-0.5 text-sm text-muted">{type.description}</p>}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold tabular-nums">{formatCurrency(type.default_price, locale)}</p>
                      <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted"><Clock3 className="h-3.5 w-3.5" />{type.default_duration} min</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : !error && <EmptyState compact icon={Layers} title={pt ? 'Nenhum serviço cadastrado' : 'No services yet'} description={pt ? 'Adicione o primeiro serviço ao lado.' : 'Add the first service using the form.'} />}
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
