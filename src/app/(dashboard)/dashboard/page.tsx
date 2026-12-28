import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, FileSpreadsheet, MapPin, Video } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { StatStrip } from '@/components/ui/stat-strip';
import { StatusBadge } from '@/components/ui/status-badge';
import { WeeklyReminders } from '@/features/dashboard/weekly-reminders';
import { activeAppointments, appointmentsOn, confirmedRevenue, mergeBirthdays, nextAppointment, pendingCount, sessionPhase, type DashboardAppointment } from '@/features/dashboard/summary';
import { appointmentTitle } from '@/features/appointments/title';
import { getCurrentProfile } from '@/lib/auth';
import { clinicDate } from '@/lib/clinic-date';
import { capitalize, formatClinicDate, formatClinicTime, formatCurrency } from '@/lib/format';
import { readAll } from '@/lib/read-all';
import { getRequestLocale } from '@/lib/request-locale';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Visão geral' };

type DashboardRow = Omit<DashboardAppointment, 'title'> & { title: string | null; appointment_type_id: string | null };

export default async function DashboardPage() {
  const locale = await getRequestLocale();
  const { supabase, profile } = await getCurrentProfile();
  const isAdmin = profile?.role === 'admin';
  const [rows, clients, services, reminders, { data: onsite }, { count: reviewCount }] = await Promise.all([
    readAll<DashboardRow>(supabase.from('appointments').select('id,title,start_date_time,end_date_time,status,price,is_remote,location,client_id,appointment_type_id,modality_confirmed,price_confirmed').order('start_date_time').order('id')),
    readAll<{ id: string; full_name: string; birth_date: string | null; birthday_month: number | null; birthday_day: number | null }>(supabase.from('clients').select('id,full_name,birth_date,birthday_month,birthday_day').order('id')),
    readAll<{ id: string; name: string }>(supabase.from('appointment_types').select('id,name').order('id')),
    isAdmin ? readAll<{ id: string; name: string; month: number; day: number }>(supabase.from('birthday_reminders').select('id,name,month,day').order('id')) : [],
    isAdmin ? supabase.from('onsite_days').select('id,date,start_time,end_time,location').gte('date', clinicDate()).order('date').limit(4) : { data: [] },
    isAdmin ? supabase.from('agenda_import_entries').select('id', { count: 'exact', head: true }).eq('state', 'review') : { count: 0 },
  ]);
  const pt = locale === 'pt-BR';
  const now = new Date();
  const clientMap = new Map(clients.map((client) => [client.id, client.full_name]));
  const serviceMap = new Map(services.map((service) => [service.id, service.name]));
  const today = appointmentsOn(rows, clinicDate(now));
  const next = nextAppointment(today, now);
  const nextClient = next && isAdmin ? clientMap.get(next.client_id) : undefined;
  const pending = pendingCount(rows);

  const summary = !today.length
    ? (pt ? 'Nenhuma sessão marcada para hoje.' : 'No sessions scheduled for today.')
    : next
      ? (pt
        ? `${today.length} ${today.length === 1 ? 'sessão' : 'sessões'} hoje. A próxima começa às ${formatClinicTime(next.start_date_time, locale)}${nextClient ? ` com ${nextClient}` : ''}.`
        : `${today.length} ${today.length === 1 ? 'session' : 'sessions'} today. The next one starts at ${formatClinicTime(next.start_date_time, locale)}${nextClient ? ` with ${nextClient}` : ''}.`)
      : (pt ? `${today.length} ${today.length === 1 ? 'sessão realizada' : 'sessões realizadas'} hoje. Não há mais nada na agenda.` : `${today.length} ${today.length === 1 ? 'session' : 'sessions'} today. Nothing else is scheduled.`);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-muted">{pt ? `Olá${profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}` : `Hello${profile?.full_name ? `, ${profile.full_name.split(' ')[0]}` : ''}`}</p>
          <h1 className="mt-1 font-display text-[clamp(1.9rem,3.6vw,2.6rem)] font-normal leading-[1.1] tracking-[-0.025em] text-foreground">
            {capitalize(formatClinicDate(now, locale, 'long'))}
          </h1>
          <p className="mt-2 text-base text-muted">{summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/calendar" className={buttonVariants()}><CalendarDays />{pt ? 'Abrir calendário' : 'Open calendar'}</Link>
          <Link href="/appointments" className={buttonVariants({ variant: 'secondary' })}>{pt ? 'Ver agendamentos' : 'View appointments'}</Link>
        </div>
      </header>

      <StatStrip
        label={pt ? 'Resumo' : 'Summary'}
        items={[
          { label: pt ? 'Atendimentos ativos' : 'Active appointments', value: activeAppointments(rows).length, hint: pt ? 'Sem cancelados ou recusados' : 'Excluding cancelled or rejected' },
          { label: pt ? 'Hoje' : 'Today', value: today.length, hint: pt ? 'Sessões na agenda de hoje' : 'Sessions on today’s schedule' },
          { label: isAdmin ? (pt ? 'Receita confirmada' : 'Confirmed revenue') : (pt ? 'Valor das sessões' : 'Session value'), value: formatCurrency(confirmedRevenue(rows), locale), hint: pt ? 'Sessões aprovadas ou concluídas' : 'Approved or completed sessions' },
          { label: isAdmin ? (pt ? 'Aguardando decisão' : 'Awaiting a decision') : (pt ? 'Pendentes' : 'Pending'), value: pending, hint: isAdmin ? (pt ? 'Atendimentos pendentes' : 'Pending appointments') : (pt ? 'A clínica vai confirmar' : 'The clinic will confirm') },
        ]}
      />

      <div className={cn('grid items-start gap-6', isAdmin && 'xl:grid-cols-[minmax(0,1fr)_360px]')}>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{pt ? 'Agenda de hoje' : 'Today’s schedule'}</CardTitle>
              <p className="mt-0.5 text-sm text-muted">{pt ? 'Horários de São Paulo' : 'São Paulo time'}</p>
            </div>
            <Link href="/calendar?view=day" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>{pt ? 'Ver o dia' : 'View day'}</Link>
          </CardHeader>
          <CardContent className="p-0">
            {today.length ? (
              <ol className="py-2">
                {today.map((row, index) => {
                  const phase = sessionPhase(row, now);
                  const client = isAdmin ? clientMap.get(row.client_id) : undefined;
                  const title = appointmentTitle({ title: row.title, client: clientMap.get(row.client_id) ?? (pt ? 'Cliente' : 'Client'), service: serviceMap.get(row.appointment_type_id ?? '') });
                  const place = row.modality_confirmed ? (row.is_remote ? (pt ? 'Online' : 'Remote') : row.location || (pt ? 'Presencial' : 'On-site')) : (pt ? 'Formato a confirmar' : 'Format to confirm');
                  const PlaceIcon = row.is_remote ? Video : MapPin;
                  return (
                    <li key={row.id} className={cn('grid grid-cols-[4.5rem_1.25rem_minmax(0,1fr)] gap-x-3 px-5', phase === 'past' && 'opacity-60')}>
                      <div className="pt-3.5 text-right">
                        <p className="font-display text-sm font-medium tabular-nums">{formatClinicTime(row.start_date_time, locale)}</p>
                        <p className="text-xs tabular-nums text-muted">{formatClinicTime(row.end_date_time, locale)}</p>
                      </div>
                      <div aria-hidden="true" className="relative flex justify-center">
                        <span className={cn('absolute w-px bg-line', index === 0 ? 'top-5' : 'top-0', index === today.length - 1 ? 'h-5' : 'bottom-0')} />
                        <span className={cn('relative mt-[1.15rem] h-3 w-3 rounded-full border-2 border-surface ring-1', phase === 'now' ? 'bg-sage ring-sage' : phase === 'past' ? 'bg-line-strong ring-line-strong' : 'bg-surface ring-primary')} />
                      </div>
                      <div className={cn('my-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg px-3 py-2.5', phase === 'now' && 'bg-primary/[0.06]')}>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{title}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-muted">
                            {client && row.title?.trim() && <span>{client}</span>}
                            <span className="inline-flex items-center gap-1"><PlaceIcon className="h-3.5 w-3.5" />{place}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          {phase === 'now' && <span className="text-xs font-semibold text-accent">{pt ? 'Agora' : 'Now'}</span>}
                          <StatusBadge status={row.status} locale={locale} />
                          <span className="w-24 text-right text-sm font-semibold tabular-nums">{row.price_confirmed ? formatCurrency(row.price, locale) : <span className="font-normal text-muted">{pt ? 'A confirmar' : 'To confirm'}</span>}</span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="p-5">
                <EmptyState icon={CalendarDays} title={pt ? 'Sua agenda está livre hoje' : 'Your schedule is clear today'} description={pt ? 'Consulte a semana completa no calendário.' : 'See the full week in the calendar.'}
                  action={<Link href="/calendar" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{pt ? 'Abrir calendário' : 'Open calendar'}</Link>} />
              </div>
            )}
          </CardContent>
        </Card>

        {isAdmin && (
          <div className="space-y-6">
            {Boolean(reviewCount) && (
              <Notice tone="warning" title={pt ? `${reviewCount} ${reviewCount === 1 ? 'registro importado precisa' : 'registros importados precisam'} de revisão` : `${reviewCount} imported ${reviewCount === 1 ? 'entry needs' : 'entries need'} review`}
                action={<Link href="/imports" className={buttonVariants({ variant: 'secondary', size: 'sm' })}><FileSpreadsheet />{pt ? 'Revisar' : 'Review'}</Link>}>
                {pt ? 'Horários em conflito ou marcações ambíguas da planilha.' : 'Conflicting times or ambiguous spreadsheet entries.'}
              </Notice>
            )}
            <WeeklyReminders birthdays={mergeBirthdays(reminders, clients)} onsite={onsite ?? []} locale={locale} />
          </div>
        )}
      </div>
    </div>
  );
}
