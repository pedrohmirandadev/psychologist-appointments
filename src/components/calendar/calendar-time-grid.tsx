'use client';

import { cn } from '@/lib/utils';
import { capitalize } from '@/lib/format';
import { isActiveStatus, statusLabel, statusTone } from '@/lib/status';
import { addDays, format, isSameDay, isToday, startOfDay } from 'date-fns';
import { enUS, ptBR } from 'date-fns/locale';
import { Plus } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { CalendarEvent, CalendarBlock, CalendarLocale as Locale } from '@/features/calendar/types';

const START_HOUR = 7;
const END_HOUR = 21;
const HOUR_HEIGHT = 64;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, index) => START_HOUR + index);
const SLOTS = HOURS.flatMap((hour) => [hour * 60, hour * 60 + 30]);
const slotTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
function eventMinutes(date: Date) { return date.getHours() * 60 + date.getMinutes(); }
/** Second line of an event. Without a written title, the title already names the client and service. */
function eventContext(event: CalendarEvent, locale: Locale) {
  if (event.rawTitle) return { short: event.person, full: `${event.person}, ${event.type}` };
  const pt = locale === 'pt-BR';
  const mode = !event.modalityConfirmed ? (pt ? 'Formato a confirmar' : 'Format to confirm') : event.isRemote ? (pt ? 'Online' : 'Remote') : (pt ? 'Presencial' : 'On-site');
  return { short: mode, full: mode };
}
const statusText = (locale: Locale, status: string) => statusLabel(status, locale);

/** Current minute, client only (the server renders no "now" line, so hydration never drifts). */
function subscribeToMinute(onChange: () => void) {
  const timer = window.setInterval(onChange, 30_000);
  return () => window.clearInterval(timer);
}
const currentMinute = () => Math.floor(Date.now() / 60_000);
function useNow() {
  const minute = useSyncExternalStore(subscribeToMinute, currentMinute, () => null);
  return minute === null ? null : new Date(minute * 60_000);
}

export function CalendarTimeGrid({ days, events, blocks, locale, canManage, onOpen, onCreate, onSchedule, view = 'week' }: {
  days: Date[]; events: CalendarEvent[]; blocks: CalendarBlock[]; locale: Locale; canManage: boolean;
  onOpen: (event: CalendarEvent) => void;
  /** Receives "yyyy-MM-ddTHH:mm", or "yyyy-MM-dd" when only the day was chosen. */
  onCreate?: (start: string) => void;
  onSchedule: (event: CalendarEvent, start: Date, duration: number) => Promise<void>;
  view?: 'day' | 'week';
}) {
  const pt = locale === 'pt-BR';
  const dateLocale = pt ? ptBR : enUS;
  const now = useNow();
  const getEvents = (day: Date) => events.filter((event) => isSameDay(event.start, day));
  const getBlocks = (day: Date) => blocks.filter((block) => block.start < addDays(startOfDay(day), 1) && block.end > startOfDay(day));
  const columns = view === 'day' ? '64px minmax(0,1fr)' : '64px repeat(7,minmax(128px,1fr))';
  const nowOffset = now ? eventMinutes(now) - START_HOUR * 60 : -1;
  const showNow = nowOffset >= 0 && nowOffset < (END_HOUR - START_HOUR) * 60;

  function onDrop(day: Date, e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/calendar-event-id');
    const dragged = events.find((event) => event.id === id);
    if (!dragged) return;
    const duration = Math.round((dragged.end.getTime() - dragged.start.getTime()) / 60_000);
    const rect = e.currentTarget.getBoundingClientRect();
    const maxStart = (END_HOUR - START_HOUR) * 60 - duration;
    if (maxStart < 0) return;
    const minutes = Math.max(0, Math.min(maxStart, Math.floor(((e.clientY - rect.top) / HOUR_HEIGHT * 60) / 15) * 15));
    const start = new Date(day);
    start.setHours(START_HOUR, minutes, 0, 0);
    void onSchedule(dragged, start, duration);
  }

  return <>
    <div className="hidden overflow-hidden rounded-xl border border-line bg-surface md:block">
      <div className="overflow-x-auto"><div className={cn('min-w-[960px]', view === 'day' && 'min-w-0')}>
        <div className="grid border-b border-line bg-surface" style={{ gridTemplateColumns: columns }}>
          <div aria-hidden="true" />
          {days.map((day) => {
            const today = isToday(day);
            return <div key={day.toISOString()} className="flex items-center gap-2 border-l border-line px-3 py-2.5">
              <span className={cn('text-xs font-medium', today ? 'text-accent' : 'text-muted')}>{capitalize(format(day, 'EEE', { locale: dateLocale }).replace('.', ''))}</span>
              <span className={cn('grid h-7 min-w-7 place-items-center rounded-full px-1 font-display text-sm font-medium tabular-nums', today && 'bg-primary text-primary-foreground')}>{format(day, 'd')}</span>
              {view === 'day' && <span className="text-sm text-muted">{format(day, pt ? "MMMM 'de' yyyy" : 'MMMM yyyy', { locale: dateLocale })}</span>}
            </div>;
          })}
        </div>
        <div className="relative grid" style={{ gridTemplateColumns: columns }}>
          <div aria-hidden="true">{HOURS.map((hour) => <div key={hour} className="relative pr-2 text-right text-xs tabular-nums text-muted" style={{ height: HOUR_HEIGHT }}><span className={cn('relative bg-surface px-0.5', hour === START_HOUR ? 'top-1' : '-top-2')}>{format(new Date(2020, 0, 1, hour), 'HH:mm')}</span></div>)}</div>
          {days.map((day) => {
            const today = isToday(day);
            return <div key={day.toISOString()} onDragOver={canManage ? (e) => e.preventDefault() : undefined} onDrop={canManage ? (e) => onDrop(day, e) : undefined}
              className={cn('relative border-l border-line', today && 'bg-primary/[0.03]')} style={{ height: HOUR_HEIGHT * HOURS.length }}>
              {HOURS.map((hour) => <div key={hour} aria-hidden="true" className={cn('absolute inset-x-0 border-t', hour === START_HOUR ? 'border-transparent' : 'border-line/70')} style={{ top: (hour - START_HOUR) * HOUR_HEIGHT }} />)}
              {HOURS.map((hour) => <div key={`h-${hour}`} aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-line/40" style={{ top: (hour - START_HOUR) * HOUR_HEIGHT + HOUR_HEIGHT / 2 }} />)}
              {/* Pointer shortcut under events and blocks; "Novo atendimento" is the keyboard and screen reader path. */}
              {canManage && onCreate && SLOTS.map((minutes) => <button key={`s-${minutes}`} type="button" tabIndex={-1} aria-hidden="true"
                title={`${pt ? 'Novo atendimento às' : 'New appointment at'} ${slotTime(minutes)}`} onClick={() => onCreate(`${format(day, 'yyyy-MM-dd')}T${slotTime(minutes)}`)}
                className="group/slot absolute inset-x-0 flex cursor-pointer items-center gap-1 px-2 text-xs font-medium tabular-nums text-accent hover:bg-primary/10" style={{ top: (minutes / 60 - START_HOUR) * HOUR_HEIGHT, height: HOUR_HEIGHT / 2 }}>
                <span className="hidden items-center gap-1 group-hover/slot:flex"><Plus className="h-3.5 w-3.5" />{slotTime(minutes)}</span>
              </button>)}
              {getBlocks(day).map((block) => {
                const windowStart = new Date(day); windowStart.setHours(START_HOUR, 0, 0, 0);
                const windowEnd = new Date(day); windowEnd.setHours(END_HOUR, 0, 0, 0);
                const start = Math.max(block.start.getTime(), windowStart.getTime());
                const end = Math.min(block.end.getTime(), windowEnd.getTime());
                if (end <= start) return null;
                const offset = (start - windowStart.getTime()) / 60000;
                const minutes = (end - start) / 60000;
                return <div key={block.id} className="calendar-block absolute inset-x-1 z-[1] overflow-hidden rounded-md px-2 py-1 text-xs font-medium" style={{ top: offset / 60 * HOUR_HEIGHT, height: Math.max(minutes / 60 * HOUR_HEIGHT, 20) }}>{block.title}</div>;
              })}
              {getEvents(day).map((event) => <EventBlock key={event.id} event={event} locale={locale} canManage={canManage && isActiveStatus(event.status)} onOpen={onOpen} onResize={(duration) => { void onSchedule(event, event.start, duration); }} />)}
              {today && showNow && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 z-[4] flex items-center" style={{ top: nowOffset / 60 * HOUR_HEIGHT }}>
                <span className="-ml-[5px] h-2.5 w-2.5 rounded-full bg-danger" /><span className="h-px flex-1 bg-danger" />
              </div>}
            </div>;
          })}
        </div>
      </div></div>
    </div>
    <div className="space-y-3 md:hidden">{days.map((day) => {
      const dayEvents = getEvents(day);
      const dayBlocks = getBlocks(day);
      return <section key={day.toISOString()} className="overflow-hidden rounded-xl border border-line bg-surface">
        <header className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <h2 className={cn('text-sm font-semibold', isToday(day) && 'text-accent')}>{capitalize(format(day, pt ? "EEEE, d 'de' MMMM" : 'EEEE, MMMM d', { locale: dateLocale }))}</h2>
          <div className="flex shrink-0 items-center gap-2">
            <span className="whitespace-nowrap text-xs tabular-nums text-muted">{dayEvents.length ? `${dayEvents.length} ${pt ? (dayEvents.length === 1 ? 'sessão' : 'sessões') : (dayEvents.length === 1 ? 'session' : 'sessions')}` : ''}</span>
            {canManage && onCreate && <button type="button" onClick={() => onCreate(format(day, 'yyyy-MM-dd'))} aria-label={`${pt ? 'Novo atendimento em' : 'New appointment on'} ${format(day, pt ? "d 'de' MMMM" : 'MMMM d', { locale: dateLocale })}`}
              className="-my-1 -mr-2 grid h-10 w-10 place-items-center rounded-lg text-accent hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"><Plus aria-hidden="true" className="h-4 w-4" /></button>}
          </div>
        </header>
        <div className="space-y-2 p-2.5">
          {dayBlocks.map((block) => <div key={block.id} className="calendar-block rounded-lg px-3 py-2 text-sm">{block.title}<span className="ml-2 tabular-nums">{block.start <= startOfDay(day) && block.end >= addDays(startOfDay(day), 1) ? (pt ? 'Dia inteiro' : 'All day') : `${format(block.start, 'HH:mm')}–${format(block.end, 'HH:mm')}`}</span></div>)}
          {dayEvents.map((event) => <button type="button" key={event.id} onClick={() => onOpen(event)} className={cn('flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-[filter] hover:brightness-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus', statusTone(event.status))} style={{ borderLeftWidth: 3, borderLeftColor: event.typeColor || undefined }}>
            <div className="w-11 shrink-0 font-display text-sm font-medium tabular-nums">{format(event.start, 'HH:mm')}</div>
            <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{event.title}</div><div className="mt-0.5 truncate text-xs opacity-80">{eventContext(event, locale).full}</div></div>
            <span className="shrink-0 text-xs font-semibold">{statusText(locale, event.status)}</span>
          </button>)}
          {!dayEvents.length && !dayBlocks.length && <p className="px-2 py-4 text-center text-sm text-muted">{pt ? 'Sem atendimentos neste dia.' : 'No appointments this day.'}</p>}
        </div>
      </section>;
    })}</div>
  </>;
}

function EventBlock({ event, locale, canManage, onOpen, onResize }: { event: CalendarEvent; locale: Locale; canManage: boolean; onOpen: (event: CalendarEvent) => void; onResize: (duration: number) => void }) {
  const startOffset = eventMinutes(event.start) - START_HOUR * 60;
  const duration = Math.max(eventMinutes(event.end) - eventMinutes(event.start), 15);
  const [resizing, setResizing] = useState<{ y: number; duration: number } | null>(null);
  const [previewDuration, setPreviewDuration] = useState(duration);
  if (startOffset < 0 || startOffset >= (END_HOUR - START_HOUR) * 60) return null;
  const top = startOffset / 60 * HOUR_HEIGHT + 1;
  const height = Math.max((resizing ? previewDuration : duration) / 60 * HOUR_HEIGHT - 3, 22);
  const compact = height < 44;
  const pt = locale === 'pt-BR';
  function onResizeMove(pointer: ReactPointerEvent<HTMLButtonElement>) {
    if (!resizing) return;
    const minutes = Math.round((resizing.duration + (pointer.clientY - resizing.y) / (HOUR_HEIGHT / 60)) / 15) * 15;
    setPreviewDuration(Math.min(480, Math.max(15, minutes)));
  }
  function onResizeEnd() {
    if (!resizing) return;
    const minutes = Math.round(previewDuration / 15) * 15;
    setResizing(null);
    if (minutes !== duration) onResize(minutes);
  }
  return <article role="button" tabIndex={0} draggable={canManage}
    onDragStart={(e) => { if (canManage) e.dataTransfer.setData('text/calendar-event-id', event.id); }}
    onClick={() => onOpen(event)}
    onKeyDown={(key) => { if (key.key === 'Enter' || key.key === ' ') { key.preventDefault(); onOpen(event); } }}
    aria-label={`${pt ? 'Detalhes:' : 'Details:'} ${event.title}, ${statusText(locale, event.status)}, ${format(event.start, 'HH:mm')}`}
    title={`${event.title}, ${event.rawTitle ? `${event.person}, ` : ''}${statusText(locale, event.status)}${canManage ? (pt ? '. Arraste para reagendar.' : '. Drag to reschedule.') : ''}`}
    className={cn('group absolute inset-x-1 z-[2] overflow-hidden rounded-md border px-2 text-left shadow-[0_1px_2px_hsl(var(--foreground)/0.08)] transition-shadow duration-150 hover:z-10 hover:shadow-[0_4px_12px_-2px_hsl(var(--foreground)/0.18)] focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus', canManage && 'cursor-grab active:cursor-grabbing', compact ? 'flex items-center gap-1.5 py-0' : 'py-1.5', statusTone(event.status), resizing && 'z-10 ring-2 ring-focus')}
    style={{ top, height, borderLeftWidth: 3, borderLeftColor: event.typeColor || undefined }}>
    {compact ? <>
      <span className="shrink-0 text-xs font-semibold tabular-nums">{format(event.start, 'HH:mm')}</span>
      <span className="truncate text-xs font-semibold">{event.title}</span>
    </> : <>
      <span className="block truncate text-sm font-semibold leading-5">{event.title}</span>
      <span className="block truncate text-xs tabular-nums opacity-85">{format(event.start, 'HH:mm')}–{format(resizing ? new Date(event.start.getTime() + previewDuration * 60_000) : event.end, 'HH:mm')}</span>
      {height >= 72 && <span className="mt-0.5 block truncate text-xs opacity-85">{eventContext(event, locale).short}</span>}
      {height >= 92 && <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--dot)]" />{statusText(locale, event.status)}</span>}
    </>}
    {canManage && <button type="button" aria-label={pt ? 'Redimensionar duração' : 'Resize duration'} title={pt ? 'Arraste para alterar a duração' : 'Drag to change duration'}
      onClick={(click) => click.stopPropagation()}
      onPointerDown={(pointer) => { pointer.preventDefault(); pointer.stopPropagation(); pointer.currentTarget.setPointerCapture(pointer.pointerId); setPreviewDuration(duration); setResizing({ y: pointer.clientY, duration }); }}
      onPointerMove={onResizeMove}
      onPointerCancel={() => setResizing(null)}
      onPointerUp={(pointer) => { pointer.stopPropagation(); onResizeEnd(); }}
      className="absolute inset-x-0 bottom-0 z-10 flex h-2 cursor-ns-resize justify-center opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus">
      <span aria-hidden="true" className="mt-0.5 h-0.5 w-6 rounded-full bg-current opacity-50" />
    </button>}
  </article>;
}
