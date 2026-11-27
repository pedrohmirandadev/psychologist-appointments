import type { Metadata } from 'next';
import { CalendarOff, Clock3 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { AvailabilityRuleForm } from '@/features/availability/components/availability-rule-form';
import { BlockSlotForm } from '@/features/availability/components/block-slot-form';
import { ClinicDirectory } from '@/features/clinic/components/clinic-directory';
import { requireAdminPage } from '@/lib/auth';
import { capitalize, formatClinicDate, formatClinicTime } from '@/lib/format';
import { getRequestLocale } from '@/lib/request-locale';

export const metadata: Metadata = { title: 'Disponibilidade' };

export default async function AvailabilityPage() {
  const locale = await getRequestLocale();
  const { supabase } = await requireAdminPage();
  const [{ data: rules, error: rulesError }, { data: blocks, error: blocksError }, { data: onsite, error: onsiteError }] = await Promise.all([
    supabase.from('availability_rules').select('id,weekday,start_time,end_time,timezone,is_active').eq('is_active', true).order('weekday').order('start_time'),
    supabase.from('blocked_slots').select('id,title,reason,start_at,end_at,kind').gte('end_at', new Date().toISOString()).order('start_at').limit(25),
    supabase.from('onsite_days').select('id,date,start_time,end_time,location,notes').order('date', { ascending: false }).limit(500),
  ]);
  const pt = locale === 'pt-BR';
  const days = pt ? ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const activeRules = rules ?? [];
  const activeBlocks = blocks ?? [];
  const byDay = [1, 2, 3, 4, 5, 6, 0].map((weekday) => ({ weekday, rules: activeRules.filter((rule) => rule.weekday === weekday) }));

  return (
    <div className="space-y-8">
      <PageHeader title={pt ? 'Disponibilidade' : 'Availability'} description={pt ? 'Horários semanais de atendimento, bloqueios pontuais e dias presenciais. Clientes só podem pedir horários dentro da disponibilidade.' : 'Weekly office hours, one-time blocks and on-site days. Clients can only request times within availability.'} />
      {(rulesError || blocksError) && <Notice tone="warning">{pt ? 'Algumas configurações não carregaram. Verifique se as migrações do Supabase foram aplicadas.' : 'Some settings did not load. Check that the Supabase migrations have been applied.'}</Notice>}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{pt ? 'Horário de atendimento' : 'Office hours'}</CardTitle>
              <CardDescription>{pt ? 'Cadastre turnos separados para deixar pausas ao longo do dia.' : 'Add separate shifts to leave breaks during the day.'}</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {activeRules.length ? (
              <ul className="divide-y divide-line">
                {byDay.map(({ weekday, rules: dayRules }) => (
                  <li key={weekday} className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-4 px-5 py-3">
                    <span className="text-sm font-medium">{days[weekday]}</span>
                    {dayRules.length ? (
                      <span className="flex flex-wrap gap-1.5">{dayRules.map((rule) => <span key={rule.id} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-raised px-2 py-1 text-sm tabular-nums"><Clock3 className="h-3.5 w-3.5 text-muted" />{rule.start_time.slice(0, 5)}–{rule.end_time.slice(0, 5)}</span>)}</span>
                    ) : <span className="text-sm text-muted">{pt ? 'Sem atendimento' : 'Closed'}</span>}
                  </li>
                ))}
              </ul>
            ) : <div className="p-5"><EmptyState compact icon={Clock3} title={pt ? 'Nenhum horário cadastrado' : 'No office hours yet'} description={pt ? 'Sem horários, clientes não conseguem pedir atendimentos.' : 'Without hours, clients cannot request appointments.'} /></div>}
            <div className="border-t border-line p-5">
              <h3 className="mb-3 font-display text-sm font-medium">{pt ? 'Adicionar turno' : 'Add a shift'}</h3>
              <AvailabilityRuleForm locale={locale} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{pt ? 'Bloquear data ou horário' : 'Block a date or time'}</CardTitle>
              <CardDescription>{pt ? 'Férias, feriados, reuniões e pausas pontuais.' : 'Time off, holidays, meetings and one-time breaks.'}</CardDescription>
            </div>
          </CardHeader>
          <CardContent><BlockSlotForm locale={locale} /></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>{pt ? 'Próximos bloqueios' : 'Upcoming blocks'}</CardTitle><span className="text-sm text-muted">{activeBlocks.length}</span></CardHeader>
        <CardContent className={activeBlocks.length ? 'p-0' : undefined}>
          {activeBlocks.length ? (
            <ul className="divide-y divide-line">
              {activeBlocks.map((block) => (
                <li key={block.id} className="flex flex-col gap-1 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold">{block.title}</p>
                    {block.reason && <p className="text-sm text-muted">{block.reason}</p>}
                  </div>
                  <p className="text-sm tabular-nums text-muted">
                    {capitalize(formatClinicDate(block.start_at, locale, 'weekday'))}, {formatClinicTime(block.start_at, locale)} – {capitalize(formatClinicDate(block.end_at, locale, 'weekday'))}, {formatClinicTime(block.end_at, locale)}
                  </p>
                </li>
              ))}
            </ul>
          ) : <EmptyState compact icon={CalendarOff} title={pt ? 'Nenhum bloqueio programado' : 'No upcoming blocks'} />}
        </CardContent>
      </Card>

      {onsiteError && <Notice tone="danger">{pt ? 'Não foi possível carregar os dias presenciais.' : 'Could not load on-site days.'}</Notice>}
      <ClinicDirectory rows={onsite ?? []} kind="onsite" locale={locale} />
    </div>
  );
}
