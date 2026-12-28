'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { capitalize } from '@/lib/format';
import { APPOINTMENT_STATUSES, isActiveStatus, statusLabel, statusTone } from '@/lib/status';
import type { ActionResult } from '@/lib/action-result';
import { updateAppointmentScheduleAction, updateAppointmentStatusAction } from '@/features/appointments/actions';
import { AppointmentFormDialog } from '@/features/appointments/components/appointment-form-dialog';
import { useAppointmentWorkspace } from '@/features/appointments/components/appointment-workspace';
import { ConfirmDialog } from '@/features/appointments/components/confirm-dialog';
import { addDays, addMonths, addWeeks, endOfMonth, format, isSameDay, isSameMonth, isToday, startOfDay, startOfMonth, startOfWeek } from 'date-fns';
import { enUS, ptBR } from 'date-fns/locale';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { QueryClient, QueryClientProvider, useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { AppointmentDetails } from './appointment-details';
import { CalendarTimeGrid } from './calendar-time-grid';
import { ContinuousWeeks } from './continuous-weeks';
import { loadCalendarWeeksAction } from '@/features/calendar/actions';
import { mergeCalendarSlices, twoWeekRange } from '@/features/calendar/ranges';
import type { CalendarEvent, CalendarBlock, CalendarSlice, CalendarFilterOptions, CalendarView as View, CalendarLocale as Locale } from '@/features/calendar/types';
export type { CalendarEvent, CalendarBlock } from '@/features/calendar/types';

function getWeekDays(date: Date) {
  const start = startOfWeek(date, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

function getMonthDays(date: Date) {
  const first = startOfMonth(date);
  const start = startOfWeek(first, { weekStartsOn: 1 });
  const last = endOfMonth(date);
  const end = startOfWeek(addDays(last, 6), { weekStartsOn: 1 });
  return Array.from({ length: Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1 }, (_, index) => addDays(start, index));
}

type CalendarShellProps = {
  locale: Locale; initialView?: View; initialEvents?: CalendarEvent[]; initialBlocked?: CalendarBlock[];
  canManage?: boolean; initialContinuousPage?: CalendarSlice; filterOptions?: CalendarFilterOptions;
};
export default function CalendarShell(props: CalendarShellProps) {
  const [client] = useState(() => new QueryClient());
  const previous = useRef({ events: props.initialEvents, blocks: props.initialBlocked });
  useEffect(() => {
    if (previous.current.events !== props.initialEvents || previous.current.blocks !== props.initialBlocked) {
      void client.invalidateQueries({ queryKey: ['calendar-weeks'] });
      previous.current = { events: props.initialEvents, blocks: props.initialBlocked };
    }
  }, [client, props.initialEvents, props.initialBlocked]);
  return <QueryClientProvider client={client}><CalendarWorkspace {...props} /></QueryClientProvider>;
}

function CalendarWorkspace({ locale, initialView = 'week', initialEvents = [], initialBlocked = [], canManage = false, initialContinuousPage, filterOptions }: CalendarShellProps) {
  const router = useRouter();
  const params = useSearchParams();
  const viewParam = params.get('view');
  const view: View = viewParam === 'day' || viewParam === 'month' || viewParam === 'week' || viewParam === 'continuous' ? viewParam : initialView;
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [personFilter, setPersonFilter] = useState('all');
  const [selected, setSelected] = useState<CalendarEvent | null>(null);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const [creating, setCreating] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [scheduleError, setScheduleError] = useState('');
  const { clients, appointmentTypes, notify } = useAppointmentWorkspace();
  const queryClient = useQueryClient();
  const toolbar = useRef<HTMLElement>(null);
  const range = twoWeekRange(format(cursor, 'yyyy-MM-dd'));
  const continuous = useInfiniteQuery({
    queryKey: ['calendar-weeks', locale, range.startDate],
    queryFn: ({ pageParam }) => loadCalendarWeeksAction(pageParam),
    initialPageParam: range.startDate,
    getNextPageParam: (lastPage) => lastPage.endDate < '9998-12-01' ? lastPage.endDate : undefined,
    initialData: initialContinuousPage?.startDate === range.startDate ? { pages: [initialContinuousPage], pageParams: [range.startDate] } : undefined,
    enabled: view === 'continuous',
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const continuousPages = continuous.data?.pages ?? [];
  const loaded = mergeCalendarSlices(continuousPages);
  const sourceEvents = view === 'continuous' ? loaded.events : initialEvents;
  const sourceBlocks = view === 'continuous' ? loaded.blocks : initialBlocked;
  const pt = locale === 'pt-BR';
  const dateLocale = pt ? ptBR : enUS;
  const days = useMemo(() => view === 'month' ? getMonthDays(cursor) : view === 'week' || view === 'continuous' ? getWeekDays(cursor) : [cursor], [cursor, view]);
  const visibleDays = view === 'month' ? days : view === 'week' ? days : [cursor];
  const events = useMemo(() => sourceEvents.filter((event) => (statusFilter === 'all' ? isActiveStatus(event.status) : event.status === statusFilter) && (typeFilter === 'all' || event.type === typeFilter) && (personFilter === 'all' || event.person === personFilter)), [sourceEvents, statusFilter, typeFilter, personFilter]);
  const types = useMemo(() => [...new Set([...(filterOptions?.types ?? []), ...sourceEvents.map((event) => event.type)])].sort((a, b) => a.localeCompare(b, 'pt-BR')), [sourceEvents, filterOptions]);
  const people = useMemo(() => [...new Set([...(filterOptions?.people ?? []), ...sourceEvents.map((event) => event.person)])].sort((a, b) => a.localeCompare(b, 'pt-BR')), [sourceEvents, filterOptions]);
  const title = view === 'continuous'
    ? (pt ? `A partir de ${format(days[0], "d 'de' MMMM", { locale: dateLocale })}` : `From ${format(days[0], 'MMMM d', { locale: dateLocale })}`)
    : view === 'month' ? capitalize(format(cursor, pt ? "MMMM 'de' yyyy" : 'MMMM yyyy', { locale: dateLocale }))
      : view === 'week' ? `${format(days[0], pt ? "d 'de' MMM" : 'MMM d', { locale: dateLocale })} – ${format(days[6], pt ? "d 'de' MMM yyyy" : 'MMM d, yyyy', { locale: dateLocale })}`
        : capitalize(format(cursor, pt ? "EEEE, d 'de' MMMM" : 'EEEE, MMMM d', { locale: dateLocale }));
  const filtersActive = statusFilter !== 'all' || typeFilter !== 'all' || personFilter !== 'all';

  function changeView(nextView: View) {
    const next = new URLSearchParams(params.toString());
    next.set('view', nextView);
    router.replace(`/calendar?${next.toString()}`, { scroll: false });
  }
  function moveDate(direction: number) {
    toolbar.current?.scrollIntoView({ block: 'start' });
    setCursor((current) => view === 'month' ? addMonths(current, direction) : view === 'continuous' ? addWeeks(current, direction * 2) : view === 'week' ? addWeeks(current, direction) : addDays(current, direction));
  }
  function goToday() {
    toolbar.current?.scrollIntoView({ block: 'start' });
    const today = startOfDay(new Date());
    setCursor(today);
    if (view === 'continuous') {
      const key = ['calendar-weeks', locale, twoWeekRange(format(today, 'yyyy-MM-dd')).startDate];
      queryClient.setQueryData<InfiniteData<CalendarSlice>>(key, (current) => current ? { ...current, pages: current.pages.slice(0, 1), pageParams: current.pageParams.slice(0, 1) } : current);
      void queryClient.invalidateQueries({ queryKey: key, exact: true, refetchType: 'all' });
    }
  }
  function announce(message: string) {
    setScheduleError('');
    notify(message);
    // New props reach every view; CalendarShell also refetches the continuous weeks.
    router.refresh();
  }
  function finish(message: string) {
    setSelected(null);
    setEditing(null);
    setCreating('');
    setCancelling(false);
    announce(message);
  }
  async function saveSchedule(event: CalendarEvent, start: Date, duration: number) {
    if (start.getTime() === event.start.getTime() && duration * 60_000 === event.end.getTime() - event.start.getTime()) return;
    setScheduleError('');
    let result: ActionResult;
    try {
      result = await updateAppointmentScheduleAction({ id: event.id, startDateTime: start.toISOString(), duration });
    } catch {
      result = { ok: false, error: pt ? 'Não foi possível alterar o horário. Verifique a conexão e tente novamente.' : 'Could not reschedule the appointment. Check your connection and try again.' };
    }
    if (result.ok) announce(pt ? 'Horário alterado.' : 'Appointment rescheduled.');
    else setScheduleError(result.error);
  }
  function eventsOn(day: Date) { return events.filter((event) => isSameDay(event.start, day)); }
  function blocksOn(day: Date) { return sourceBlocks.filter((block) => isSameDay(block.start, day)); }
  const counts = { total: events.length, pending: events.filter((event) => event.status === 'pending').length, approved: events.filter((event) => event.status === 'approved').length };

  return <div className="space-y-4">
    <section ref={toolbar} style={{ scrollMarginTop: 72 }} className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-medium leading-tight sm:truncate sm:text-[1.75rem]">{title}</h1>
          <p className="mt-1 text-sm text-muted">{view === 'continuous'
            ? (pt ? 'Role a página para carregar mais duas semanas. Os totais consideram as semanas carregadas.' : 'Scroll to load two more weeks. Totals cover loaded weeks.')
            : canManage && view === 'month' ? (pt ? 'Clique em um dia para agendar ou em um atendimento para ver os detalhes.' : 'Click a day to book, or an appointment to see details.')
              : canManage ? <><span className="hidden md:inline">{pt ? 'Clique em um horário livre para agendar ou em um atendimento para ver os detalhes. Arraste para reagendar.' : 'Click a free time to book, or an appointment to see details. Drag to reschedule.'}</span>
                <span className="md:hidden">{pt ? 'Toque no + do dia para agendar ou em um atendimento para ver os detalhes.' : 'Tap + on a day to book, or an appointment to see details.'}</span></>
                : (pt ? 'Selecione um atendimento para ver os detalhes.' : 'Select an appointment to see its details.')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-line bg-surface">
            <button type="button" aria-label={pt ? 'Período anterior' : 'Previous period'} onClick={() => moveDate(-1)} className="grid h-9 w-9 place-items-center rounded-l-lg text-muted hover:bg-raised hover:text-foreground"><ChevronLeft className="h-4 w-4" /></button>
            <button type="button" onClick={goToday} className="h-9 border-x border-line px-3 text-sm font-semibold hover:bg-raised">{pt ? 'Hoje' : 'Today'}</button>
            <button type="button" aria-label={pt ? 'Próximo período' : 'Next period'} onClick={() => moveDate(1)} className="grid h-9 w-9 place-items-center rounded-r-lg text-muted hover:bg-raised hover:text-foreground"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <Segmented label={pt ? 'Visualização' : 'View'} value={view} onChange={changeView} options={[
            { value: 'day', label: pt ? 'Dia' : 'Day' },
            { value: 'week', label: pt ? 'Semana' : 'Week' },
            { value: 'month', label: pt ? 'Mês' : 'Month' },
            { value: 'continuous', label: pt ? 'Contínua' : 'Continuous' },
          ]} />
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-2 text-sm">
          <Counter label={pt ? 'atendimentos' : 'appointments'} value={counts.total} />
          <Counter label={pt ? 'aprovados' : 'approved'} value={counts.approved} status="approved" />
          <Counter label={pt ? 'pendentes' : 'pending'} value={counts.pending} status="pending" />
        </div>
        <div className="grid flex-1 gap-2 sm:grid-cols-3 lg:ml-auto lg:max-w-[640px]">
          <Select aria-label={pt ? 'Filtrar por status' : 'Filter by status'} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-9"><option value="all">{pt ? 'Ativos e concluídos' : 'Active and completed'}</option>{APPOINTMENT_STATUSES.map((status) => <option value={status} key={status}>{statusLabel(status, locale)}</option>)}</Select>
          <Select aria-label={pt ? 'Filtrar por serviço' : 'Filter by service'} value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="h-9"><option value="all">{pt ? 'Todos os serviços' : 'All services'}</option>{types.map((type) => <option value={type} key={type}>{type}</option>)}</Select>
          <Select aria-label={pt ? 'Filtrar por cliente' : 'Filter by client'} value={personFilter} onChange={(event) => setPersonFilter(event.target.value)} className="h-9"><option value="all">{pt ? 'Todos os clientes' : 'All clients'}</option>{people.map((person) => <option value={person} key={person}>{person}</option>)}</Select>
        </div>
        {filtersActive && <Button type="button" variant="ghost" size="sm" onClick={() => { setStatusFilter('all'); setTypeFilter('all'); setPersonFilter('all'); }}>{pt ? 'Limpar filtros' : 'Clear filters'}</Button>}
      </div>
    </section>

    {/* Fixed, so it is seen wherever the drag happened. */}
    {scheduleError && <div className="fixed inset-x-4 bottom-4 z-[70] mx-auto max-w-xl rounded-lg bg-surface shadow-[0_12px_32px_-8px_hsl(198_46%_10%/0.3)]">
      <Notice tone="danger" title={pt ? 'O horário não foi alterado' : 'The time was not changed'}
        action={<button type="button" onClick={() => setScheduleError('')} aria-label={pt ? 'Dispensar aviso' : 'Dismiss message'} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"><X className="h-4 w-4" /></button>}>{scheduleError}</Notice>
    </div>}
    {view === 'continuous' ? <ContinuousWeeks pages={continuousPages} events={events} blocks={sourceBlocks} locale={locale} canManage={canManage} onOpen={setSelected} onCreate={setCreating} onSchedule={saveSchedule}
      loading={continuous.isPending} fetching={continuous.isFetchingNextPage} failed={continuous.isError} canLoadMore={Boolean(continuous.hasNextPage)} paused={Boolean(selected || editing || creating) || continuous.isRefetching}
      onLoadMore={() => { void continuous.fetchNextPage({ cancelRefetch: false }); }}
      onRetry={() => { if (continuous.isFetchNextPageError) void continuous.fetchNextPage({ cancelRefetch: false }); else void continuous.refetch(); }} />
      : view === 'month' ? <MonthView days={days} cursor={cursor} locale={locale} getEvents={eventsOn} getBlocks={blocksOn} openEvent={setSelected} onCreate={canManage ? setCreating : undefined} />
        : <CalendarTimeGrid days={visibleDays} events={events} blocks={sourceBlocks} locale={locale} canManage={canManage} onOpen={setSelected} onCreate={setCreating} onSchedule={saveSchedule} view={view} />}

    {view !== 'continuous' && !events.length && !sourceBlocks.length && (
      <Card><CardContent>
        <EmptyState compact icon={CalendarDays}
          title={filtersActive ? (pt ? 'Nenhum atendimento com estes filtros' : 'No appointments match these filters') : view === 'month' ? (pt ? 'Nenhum atendimento neste mês' : 'No appointments this month') : (pt ? 'Nenhum atendimento neste período' : 'No appointments in this period')}
          description={filtersActive ? (pt ? 'Limpe os filtros para ver toda a agenda.' : 'Clear the filters to see the whole schedule.') : canManage ? (pt ? 'Use “Novo atendimento” ou configure os horários em Disponibilidade.' : 'Use “New appointment” or set up hours in Availability.') : undefined} />
      </CardContent></Card>
    )}

    {selected && <AppointmentDetails event={selected} locale={locale} canManage={canManage} onClose={() => setSelected(null)}
      onEdit={() => { setEditing(selected); setSelected(null); }} onCancel={() => setCancelling(true)} />}
    {selected && cancelling && <ConfirmDialog locale={locale} title={pt ? 'Cancelar este atendimento?' : 'Cancel this appointment?'} confirmLabel={pt ? 'Confirmar cancelamento' : 'Confirm cancellation'}
      onConfirm={() => updateAppointmentStatusAction(selected.id, 'cancelled')} onClose={() => setCancelling(false)} onDone={() => finish(pt ? 'Atendimento cancelado.' : 'Appointment cancelled.')}>
      <p className="font-medium">{selected.title}, {format(selected.start, pt ? "d 'de' MMMM, HH:mm" : 'MMMM d, HH:mm', { locale: dateLocale })}</p>
      <p className="mt-1 text-muted">{pt ? 'O horário fica livre. O registro continua no histórico como cancelado.' : 'The time becomes available. The record stays in the history as cancelled.'}</p>
    </ConfirmDialog>}
    {editing && <AppointmentFormDialog locale={locale} appointment={editing} appointmentTypes={appointmentTypes} clients={clients}
      onClose={() => setEditing(null)} onSaved={() => finish(pt ? 'Alterações salvas.' : 'Changes saved.')} />}
    {creating && <AppointmentFormDialog locale={locale} start={creating} appointmentTypes={appointmentTypes} clients={clients}
      onClose={() => setCreating('')} onSaved={() => finish(pt ? 'Atendimento criado.' : 'Appointment created.')} />}
  </div>;
}

function Counter({ label, value, status }: { label: string; value: number; status?: 'approved' | 'pending' }) {
  return <p className="flex items-center gap-1.5">
    {status && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: `hsl(var(--status-${status}-dot))` }} />}
    <span className="font-display font-medium tabular-nums">{value}</span>
    <span className="text-muted">{label}</span>
  </p>;
}

function MonthView({ days, cursor, locale, getEvents, getBlocks, openEvent, onCreate }: { days: Date[]; cursor: Date; locale: Locale; getEvents: (day: Date) => CalendarEvent[]; getBlocks: (day: Date) => CalendarBlock[]; openEvent: (event: CalendarEvent) => void; onCreate?: (start: string) => void }) {
  const pt = locale === 'pt-BR';
  const weekLabels = pt ? ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  return <Card className="overflow-hidden"><div className="overflow-x-auto"><div className="min-w-[760px]">
    <div className="grid grid-cols-7 border-b border-line bg-raised">{weekLabels.map((day) => <div key={day} className="px-3 py-2.5 text-xs font-semibold text-muted">{day}</div>)}</div>
    <div className="grid grid-cols-7">{days.map((day) => {
      const dayEvents = getEvents(day);
      const blocks = getBlocks(day);
      const outside = !isSameMonth(day, cursor);
      return <div key={day.toISOString()} className={cn('group/day relative min-h-32 border-b border-r border-line p-1.5 [&:nth-child(7n)]:border-r-0', outside && 'bg-raised/60')}>
        {/* Fills the cell under its content; the appointments keep their own clicks. */}
        {onCreate && <button type="button" onClick={() => onCreate(format(day, 'yyyy-MM-dd'))} aria-label={`${pt ? 'Novo atendimento em' : 'New appointment on'} ${format(day, pt ? "d 'de' MMMM" : 'MMMM d', { locale: pt ? ptBR : enUS })}`}
          className="absolute inset-0 flex items-start justify-end p-2.5 text-accent hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
          <Plus aria-hidden="true" className="h-4 w-4 opacity-0 group-focus-within/day:opacity-100 group-hover/day:opacity-100" /></button>}
        <div className="pointer-events-none relative">
        <div className={cn('mb-1 ml-1 mt-0.5 grid h-7 w-7 place-items-center rounded-full text-sm tabular-nums', isToday(day) ? 'bg-primary font-semibold text-primary-foreground' : outside ? 'text-muted/70' : 'font-medium')}>{format(day, 'd')}</div>
        <div className="space-y-1">
          {dayEvents.slice(0, 3).map((event) => <button key={event.id} onClick={() => openEvent(event)} type="button" aria-label={`${event.title}, ${statusLabel(event.status, locale)}, ${format(event.start, 'HH:mm')}`}
            className={cn('pointer-events-auto flex w-full items-center gap-1.5 truncate rounded-md border px-1.5 py-1 text-left text-xs transition-[filter] hover:brightness-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus', statusTone(event.status))}
            style={{ borderLeftWidth: 3, borderLeftColor: event.typeColor || undefined }}>
            <span className="shrink-0 font-semibold tabular-nums">{format(event.start, 'HH:mm')}</span>
            <span className="truncate">{event.title}</span>
          </button>)}
          {blocks.slice(0, 1).map((block) => <div key={block.id} className="calendar-block truncate rounded-md px-1.5 py-1 text-xs font-medium">{block.title}</div>)}
          {dayEvents.length > 3 && <p className="pointer-events-auto px-1.5 text-xs font-medium text-muted">+{dayEvents.length - 3} {pt ? 'mais' : 'more'}</p>}
        </div>
        </div>
      </div>;
    })}</div>
  </div></div></Card>;
}
