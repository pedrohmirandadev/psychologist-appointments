'use client';

import { useEffect, useRef } from 'react';
import { addDays, format, startOfDay } from 'date-fns';
import { enUS, ptBR } from 'date-fns/locale';
import { ArrowDown, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CalendarTimeGrid } from './calendar-time-grid';
import { addCalendarDays } from '@/features/calendar/ranges';
import type { CalendarBlock, CalendarEvent, CalendarLocale, CalendarSlice } from '@/features/calendar/types';

export function ContinuousWeeks({ pages, events, blocks, locale, canManage, onOpen, onCreate, onSchedule, loading, fetching, failed, canLoadMore, paused, onLoadMore, onRetry }: {
  pages: CalendarSlice[]; events: CalendarEvent[]; blocks: CalendarBlock[]; locale: CalendarLocale; canManage: boolean;
  onOpen: (event: CalendarEvent) => void;
  onCreate?: (start: string) => void;
  onSchedule: (event: CalendarEvent, start: Date, duration: number) => Promise<void>;
  loading: boolean; fetching: boolean; failed: boolean; canLoadMore: boolean; paused: boolean;
  onLoadMore: () => void; onRetry: () => void;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const pt = locale === 'pt-BR';
  const dateLocale = pt ? ptBR : enUS;
  const weeks = pages.flatMap((page) => [page.startDate, addCalendarDays(page.startDate, 7)]);
  useEffect(() => {
    if (!sentinel.current || loading || fetching || failed || paused || !canLoadMore || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) onLoadMore();
    }, { rootMargin: '360px 0px', threshold: 0 });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [loading, fetching, failed, paused, canLoadMore, onLoadMore, pages.length]);

  return <div className="space-y-8">
    {weeks.map((startDate) => {
      const first = new Date(`${startDate}T12:00:00`);
      const days = Array.from({ length: 7 }, (_, index) => addDays(first, index));
      const eventCount = events.filter((event) => event.start >= startOfDay(first) && event.start < startOfDay(addDays(first, 7))).length;
      const title = pt
        ? `${format(first, "d 'de' MMM", { locale: dateLocale })} – ${format(days[6], "d 'de' MMM yyyy", { locale: dateLocale })}`
        : `${format(first, 'MMM d', { locale: dateLocale })} – ${format(days[6], 'MMM d, yyyy', { locale: dateLocale })}`;
      return <section key={startDate} aria-labelledby={`week-${startDate}`} className="space-y-3" style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 1010px' }}>
        <header className="flex items-baseline justify-between gap-2 px-1">
          <h2 id={`week-${startDate}`} className="font-display text-lg font-medium">{title}</h2>
          <span className="text-sm tabular-nums text-muted">{eventCount} {pt ? (eventCount === 1 ? 'atendimento' : 'atendimentos') : (eventCount === 1 ? 'appointment' : 'appointments')}</span>
        </header>
        <CalendarTimeGrid days={days} events={events} blocks={blocks} locale={locale} canManage={canManage} onOpen={onOpen} onCreate={onCreate} onSchedule={onSchedule} />
      </section>;
    })}
    {loading && <div role="status" className="flex min-h-64 items-center justify-center gap-3 rounded-xl border border-line bg-surface text-sm text-muted"><LoaderCircle aria-hidden="true" className="h-5 w-5 animate-spin motion-reduce:animate-none" />{pt ? 'Carregando as primeiras duas semanas…' : 'Loading the first two weeks…'}</div>}
    <div ref={sentinel} style={{ overflowAnchor: 'none' }} className="flex min-h-28 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line-strong/70 p-5 text-center">
      <p role="status" aria-live="polite" className="text-sm text-muted">{fetching ? (pt ? 'Carregando mais duas semanas…' : 'Loading two more weeks…') : `${weeks.length} ${pt ? 'semanas carregadas' : 'weeks loaded'}`}</p>
      {failed ? <>
        <p role="alert" className="text-sm text-danger">{pt ? 'Não foi possível carregar as semanas. Sua posição e os horários já carregados foram mantidos.' : 'Could not load weeks. Your position and loaded appointments were kept.'}</p>
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>{pt ? 'Tentar novamente' : 'Try again'}</Button>
      </> : canLoadMore && <Button type="button" variant="secondary" size="sm" disabled={loading || fetching} onClick={onLoadMore}>{fetching ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <ArrowDown aria-hidden="true" />}{pt ? 'Carregar mais 2 semanas' : 'Load 2 more weeks'}</Button>}
    </div>
  </div>;
}
