import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ClipboardList, Inbox, MapPin, Video } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { StatStrip } from '@/components/ui/stat-strip';
import { StatusBadge } from '@/components/ui/status-badge';
import { AppointmentAdminActions } from '@/features/appointments/components/appointment-admin-actions';
import { AppointmentRequestForm } from '@/features/appointments/components/appointment-request-form';
import { appointmentTitle } from '@/features/appointments/title';
import { getCurrentProfile, requireAdminPage } from '@/lib/auth';
import { clinicDateParts, formatClinicDate, formatClinicTime, formatCurrency } from '@/lib/format';
import type { Locale } from '@/lib/i18n';
import { readAll } from '@/lib/read-all';
import { getRequestLocale } from '@/lib/request-locale';
import { isConfirmedStatus } from '@/lib/status';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Agendamentos' };
const PAGE_SIZE = 80;

type AppointmentRow = { id: string; title: string | null; price: number | string; start_date_time: string; end_date_time: string; status: string; is_remote: boolean; location: string | null; meeting_url: string | null; client_id: string; appointment_type_id: string | null; notes: string | null; price_confirmed: boolean; modality_confirmed: boolean };

export default async function AppointmentsPage({ searchParams }: { searchParams?: Promise<{ page?: string }> }) {
  const locale = await getRequestLocale();
  const context = await getCurrentProfile();
  const admin = context.profile?.role === 'admin';
  const { supabase } = admin ? await requireAdminPage() : context;
  const params = (await searchParams) ?? {};
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.page ?? '1') || 1));
  const [{ data: appointments, count, error }, { data: requests }, { data: types }, clients] = await Promise.all([
    supabase.from('appointments').select('id,title,price,start_date_time,end_date_time,status,is_remote,location,meeting_url,client_id,appointment_type_id,notes,price_confirmed,modality_confirmed', { count: 'exact' }).order('start_date_time', { ascending: false }).order('id').range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    supabase.from('appointment_requests').select('id,title,notes,preferred_start,duration,status,appointment_type_id,client_id,is_remote,location,meeting_url,proposed_price').order('created_at', { ascending: false }).limit(50),
    supabase.from('appointment_types').select('id,name,default_duration,default_price,is_active,is_default,is_remote').order('name'),
    readAll<{ id: string; full_name: string }>(supabase.from('clients').select('id,full_name').order('id')),
  ]);
  const pt = locale === 'pt-BR';
  if (error) throw new Error(pt ? 'Não foi possível carregar os atendimentos.' : 'Could not load appointments.');
  const rows = (appointments ?? []) as AppointmentRow[];
  const clientMap = new Map(clients.map((client) => [client.id, client.full_name || (pt ? 'Cliente' : 'Client')]));
  // Every service has a name here, even an inactive one; only active services can be requested.
  const serviceMap = new Map((types ?? []).map((type) => [type.id, type.name]));
  const titleOf = (row: { title: string | null; client_id: string; appointment_type_id: string | null }) => appointmentTitle({
    title: row.title, client: clientMap.get(row.client_id) ?? (pt ? 'Cliente' : 'Client'), service: serviceMap.get(row.appointment_type_id ?? ''),
  });
  const pendingRequests = (requests ?? []).filter((request) => request.status === 'pending');
  const confirmedCount = rows.filter((row) => isConfirmedStatus(row.status)).length;
  const total = rows.filter((row) => row.price_confirmed).reduce((sum, row) => sum + Number(row.price), 0);
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <PageHeader
        title={pt ? 'Agendamentos' : 'Appointments'}
        description={admin
          ? (pt ? 'Pedidos dos clientes e histórico de atendimentos. Os totais abaixo se referem à página exibida.' : 'Client requests and appointment history. Totals below refer to the page shown.')
          : (pt ? 'Seus pedidos e atendimentos com a clínica.' : 'Your requests and appointments with the clinic.')}
      />
      <StatStrip
        label={pt ? 'Resumo' : 'Summary'}
        items={[
          { label: pt ? 'Pedidos aguardando resposta' : 'Requests awaiting a reply', value: pendingRequests.length },
          { label: pt ? 'Atendimentos aprovados ou concluídos' : 'Approved or completed', value: confirmedCount },
          { label: admin ? (pt ? 'Valor confirmado' : 'Confirmed value') : (pt ? 'Total das sessões' : 'Session total'), value: formatCurrency(total, locale) },
        ]}
      />

      {admin ? (
        <>
          <Card>
            <CardHeader>
              <div>
                <CardTitle>{pt ? 'Pedidos de clientes' : 'Client requests'}</CardTitle>
                <CardDescription>{pt ? 'Aprove para incluir na agenda ou recuse para avisar o cliente.' : 'Approve to add to the schedule, or reject to let the client know.'}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className={cn(requests?.length && 'p-0')}>
              {requests?.length ? (
                <ul className="divide-y divide-line">
                  {requests.map((request) => (
                    <li key={request.id} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold">{titleOf(request)}</p>
                          <StatusBadge status={request.status} locale={locale} />
                        </div>
                        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted">
                          {request.title?.trim() && <span className="font-medium text-foreground/80">{clientMap.get(request.client_id) ?? (pt ? 'Cliente' : 'Client')}</span>}
                          <span>{formatClinicDate(request.preferred_start, locale)}, {formatClinicTime(request.preferred_start, locale)}</span>
                          <span>{request.is_remote ? (pt ? 'Online' : 'Remote') : request.location || (pt ? 'Presencial' : 'On-site')}</span>
                          <span className="tabular-nums">{formatCurrency(request.proposed_price, locale)}</span>
                        </p>
                        {request.notes && <p className="mt-1 line-clamp-2 text-sm text-muted">{request.notes}</p>}
                      </div>
                      <AppointmentAdminActions id={request.id} status={request.status} request locale={locale} />
                    </li>
                  ))}
                </ul>
              ) : <EmptyState compact icon={Inbox} title={pt ? 'Nenhum pedido no momento' : 'No requests right now'} description={pt ? 'Pedidos feitos pelos clientes aparecem aqui.' : 'Requests made by clients appear here.'} />}
            </CardContent>
          </Card>
          <AppointmentList rows={rows} clientMap={clientMap} titleOf={titleOf} locale={locale} admin />
        </>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
          <AppointmentList rows={rows} clientMap={clientMap} titleOf={titleOf} locale={locale} />
          <div className="space-y-6 xl:sticky xl:top-20">
          {Boolean(requests?.length) && (
            <Card>
              <CardHeader><CardTitle>{pt ? 'Seus pedidos' : 'Your requests'}</CardTitle></CardHeader>
              <ul className="divide-y divide-line">
                {(requests ?? []).slice(0, 6).map((request) => (
                  <li key={request.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{titleOf(request)}</p>
                      <p className="text-sm tabular-nums text-muted">{formatClinicDate(request.preferred_start, locale)}, {formatClinicTime(request.preferred_start, locale)}</p>
                    </div>
                    <StatusBadge status={request.status} locale={locale} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card>
            <CardHeader>
              <div>
                <CardTitle>{pt ? 'Pedir um horário' : 'Request a time'}</CardTitle>
                <CardDescription>{pt ? 'Escolha um serviço e sugira um horário. A clínica confirma a disponibilidade.' : 'Choose a service and suggest a time. The clinic will confirm availability.'}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <AppointmentRequestForm appointmentTypes={(types ?? []).filter((type) => type.is_active)} locale={locale} />
            </CardContent>
          </Card>
          </div>
        </div>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label={pt ? 'Paginação' : 'Pagination'}>
          {page > 1 ? <Link href={`/appointments?page=${page - 1}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}><ChevronLeft />{pt ? 'Anterior' : 'Previous'}</Link> : <span />}
          <p className="text-sm text-muted">{pt ? `Página ${page} de ${pages} · ${count ?? 0} registros` : `Page ${page} of ${pages} · ${count ?? 0} records`}</p>
          {page < pages ? <Link href={`/appointments?page=${page + 1}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{pt ? 'Próxima' : 'Next'}<ChevronRight /></Link> : <span />}
        </nav>
      )}
    </div>
  );
}

function AppointmentList({ rows, clientMap, titleOf, locale, admin = false }: { rows: AppointmentRow[]; clientMap: Map<string, string>; titleOf: (row: AppointmentRow) => string; locale: Locale; admin?: boolean }) {
  const pt = locale === 'pt-BR';
  return (
    <Card>
      <CardHeader><CardTitle>{pt ? 'Atendimentos' : 'Appointments'}</CardTitle><span className="text-sm text-muted">{pt ? 'Mais recentes primeiro' : 'Most recent first'}</span></CardHeader>
      <CardContent className={cn(rows.length && 'p-0')}>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((row) => {
              const date = clinicDateParts(row.start_date_time, locale);
              const PlaceIcon = row.is_remote ? Video : MapPin;
              const imported = admin && row.notes?.includes('AGENDA!');
              return (
                <li key={row.id} className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-4 gap-y-3 px-5 py-4 md:grid-cols-[3.25rem_minmax(0,1fr)_auto] md:items-center">
                  <div className="rounded-lg border border-line bg-raised py-1.5 text-center leading-none">
                    <p className="text-[0.7rem] font-semibold uppercase text-muted">{date.month}</p>
                    <p className="mt-1 font-display text-lg font-medium tabular-nums">{date.day}</p>
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold">{titleOf(row)}</p>
                      <StatusBadge status={row.status} locale={locale} />
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
                      {admin && row.title?.trim() && <span className="font-medium text-foreground/80">{clientMap.get(row.client_id) ?? (pt ? 'Cliente' : 'Client')}</span>}
                      <span className="tabular-nums">{formatClinicTime(row.start_date_time, locale)}–{formatClinicTime(row.end_date_time, locale)}</span>
                      <span className="inline-flex items-center gap-1"><PlaceIcon className="h-3.5 w-3.5" />{row.modality_confirmed ? (row.is_remote ? (pt ? 'Online' : 'Remote') : row.location || (pt ? 'Presencial' : 'On-site')) : (pt ? 'Formato a confirmar' : 'Format to confirm')}</span>
                    </p>
                    {row.notes && <p className="mt-1 line-clamp-1 text-sm text-muted">{row.notes}</p>}
                    {imported && <Link href={`/imports?state=imported&q=${encodeURIComponent(clientMap.get(row.client_id) ?? '')}`} className="mt-1.5 inline-block text-sm font-semibold text-accent hover:underline">{pt ? 'Revisar dados importados' : 'Review imported data'}</Link>}
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 md:col-span-1 md:justify-end">
                    <span className="text-sm font-semibold tabular-nums">{row.price_confirmed ? formatCurrency(row.price, locale) : <span className="font-normal text-muted">{pt ? 'Valor a confirmar' : 'Price to confirm'}</span>}</span>
                    {admin && <AppointmentAdminActions id={row.id} status={row.status} locale={locale} />}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : <EmptyState compact icon={ClipboardList} title={pt ? 'Nenhum atendimento ainda' : 'No appointments yet'} description={admin ? (pt ? 'Use “Novo atendimento” no topo da página.' : 'Use “New appointment” at the top of the page.') : (pt ? 'Peça um horário ao lado.' : 'Request a time using the form.')} />}
      </CardContent>
    </Card>
  );
}
