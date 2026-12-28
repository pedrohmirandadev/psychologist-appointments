'use client';

import { useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { clinicDate } from '@/lib/clinic-date';
import { capitalize } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { TIME_SLOTS, addDays, addMonths, clampDate, dateParts, daysInMonth, inLimits, monthWeeks, weekdayIndex, type DateLimits, type PickerLocale, type PickerMode } from './date-text';
import { controlClass } from './input';

const GAP = 6;
const MARGIN = 8;

/** Opens in the browser's top layer (above modal dialogs, never clipped) and follows the field. */
function useAnchoredPopover(ref: RefObject<HTMLDivElement | null>, anchorRef: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (typeof element.showPopover === 'function' && !element.matches(':popover-open')) element.showPopover();
    const place = () => {
      const anchor = anchorRef.current?.getBoundingClientRect();
      if (!anchor) return;
      const width = document.documentElement.clientWidth;
      // The visual viewport shrinks when a phone keyboard opens.
      const height = Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight);
      const below = anchor.bottom + GAP;
      const above = anchor.top - GAP - element.offsetHeight;
      const top = below + element.offsetHeight + MARGIN <= height ? below : above >= MARGIN ? above : height - element.offsetHeight - MARGIN;
      element.style.top = `${Math.max(MARGIN, top)}px`;
      element.style.left = `${Math.max(MARGIN, Math.min(anchor.left, width - element.offsetWidth - MARGIN))}px`;
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [ref, anchorRef]);
}

const compactSelect = 'h-9 cursor-pointer appearance-none rounded-lg bg-transparent py-0 pl-2 pr-6 text-sm font-semibold transition-colors hover:bg-sunken';

export function DatePickerPopover({ id, label, mode, locale, min, max, date, time, cursor, required, focusGrid, anchorRef, gridRef, onCursor, onDate, onTime, onClear, onDone }: DateLimits & {
  id: string; label: string; mode: PickerMode; locale: PickerLocale;
  /** Chosen day and time; '' while missing. */
  date: string; time: string;
  /** Day that owns the keyboard focus and decides the visible month. */
  cursor: string; required?: boolean; focusGrid: boolean;
  anchorRef: RefObject<HTMLElement | null>; gridRef: RefObject<HTMLTableElement | null>;
  onCursor: (date: string) => void; onDate: (date: string) => void; onTime: (time: string, done: boolean) => void; onClear: () => void; onDone: () => void;
}) {
  const pt = locale === 'pt-BR';
  const ref = useRef<HTMLDivElement>(null);
  const slotsRef = useRef<HTMLDivElement>(null);
  const moveFocus = useRef(focusGrid);
  const timeId = useId();
  const [topLayer] = useState(() => typeof HTMLElement.prototype.showPopover === 'function');
  useAnchoredPopover(ref, anchorRef);

  const limits = { min, max };
  const today = clinicDate();
  const { year, month } = dateParts(cursor);
  const currentYear = dateParts(today).year;
  const firstYear = Math.min(min ? dateParts(min).year : currentYear - 110, year);
  const lastYear = Math.max(max ? dateParts(max).year : currentYear + 10, year);
  const months = Array.from({ length: 12 }, (_, index) => capitalize(new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, index, 1)))));
  // 1 January 2024 was a Monday.
  const weekdays = Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(2024, 0, index + 1))).map((day) => ({
    short: new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(day).replace('.', ''),
    long: new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(day),
  }));
  const dayLabel = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const monthStart = `${cursor.slice(0, 8)}01`;
  const monthEnd = `${cursor.slice(0, 8)}${daysInMonth(year, month)}`;
  const go = (next: string) => onCursor(clampDate(next, limits));

  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current?.querySelector<HTMLElement>('button[tabindex="0"]')?.focus({ preventScroll: true });
  }, [cursor, gridRef]);

  const activeSlot = TIME_SLOTS.includes(time) ? time : TIME_SLOTS.find((slot) => slot > time && time) ?? '08:00';
  useLayoutEffect(() => {
    const list = slotsRef.current;
    const slot = list?.querySelector<HTMLElement>('[tabindex="0"]');
    if (list && slot) list.scrollTop = slot.offsetTop - (list.clientHeight - slot.offsetHeight) / 2;
  }, [activeSlot]);

  function onGridKey(event: React.KeyboardEvent) {
    const next = {
      ArrowLeft: () => addDays(cursor, -1), ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7), ArrowDown: () => addDays(cursor, 7),
      Home: () => addDays(cursor, -weekdayIndex(cursor)), End: () => addDays(cursor, 6 - weekdayIndex(cursor)),
      PageUp: () => addMonths(cursor, event.shiftKey ? -12 : -1), PageDown: () => addMonths(cursor, event.shiftKey ? 12 : 1),
    }[event.key];
    if (!next) return;
    event.preventDefault();
    const target = clampDate(next(), limits);
    if (target === cursor) return;
    moveFocus.current = true;
    onCursor(target);
  }

  function onSlotKey(event: React.KeyboardEvent<HTMLButtonElement>) {
    const slots = Array.from(slotsRef.current?.querySelectorAll('button') ?? []);
    const index = slots.indexOf(event.currentTarget);
    const next = { ArrowUp: index - 1, ArrowLeft: index - 1, ArrowDown: index + 1, ArrowRight: index + 1, Home: 0, End: slots.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    slots[Math.max(0, Math.min(slots.length - 1, next))]?.focus();
  }

  return (
    <div
      ref={ref} id={id} role="dialog" aria-label={label} popover={topLayer ? 'manual' : undefined}
      className={cn('fixed inset-auto z-50 m-0 max-h-[calc(100dvh-1rem)] w-80 max-w-[calc(100vw-1rem)] animate-toast-in overflow-y-auto rounded-xl border border-line bg-surface p-3 text-foreground shadow-[0_16px_40px_-8px_hsl(198_46%_10%/0.3)]', mode === 'datetime' && 'sm:w-[28rem]')}
    >
      <div className={cn(mode === 'datetime' && 'sm:grid sm:grid-cols-[1fr_7.5rem] sm:gap-3')}>
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-1">
            <Button type="button" variant="ghost" size="icon" aria-label={pt ? 'Mês anterior' : 'Previous month'} disabled={Boolean(min && monthStart <= min)} onClick={() => go(addMonths(cursor, -1))}><ChevronLeft /></Button>
            <div className="flex min-w-0 items-center">
              <span className="relative">
                <select aria-label={pt ? 'Mês' : 'Month'} value={month} onChange={(event) => go(addMonths(cursor, Number(event.target.value) - month))} className={compactSelect}>
                  {months.map((name, index) => <option key={name} value={index + 1} className="bg-surface text-foreground">{name}</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              </span>
              <span className="relative">
                <select aria-label={pt ? 'Ano' : 'Year'} value={year} onChange={(event) => go(addMonths(cursor, (Number(event.target.value) - year) * 12))} className={cn(compactSelect, 'tabular-nums')}>
                  {Array.from({ length: lastYear - firstYear + 1 }, (_, index) => lastYear - index).map((option) => <option key={option} value={option} className="bg-surface text-foreground">{option}</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              </span>
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label={pt ? 'Próximo mês' : 'Next month'} disabled={Boolean(max && monthEnd >= max)} onClick={() => go(addMonths(cursor, 1))}><ChevronRight /></Button>
          </div>
          <table ref={gridRef} role="grid" aria-label={`${months[month - 1]} ${year}`} onKeyDown={onGridKey} className="mt-2 w-full table-fixed border-collapse">
            <thead><tr>{weekdays.map((day) => <th key={day.long} scope="col" abbr={day.long} className="pb-1 text-center text-xs font-medium text-muted">{day.short}</th>)}</tr></thead>
            <tbody>
              {monthWeeks(cursor).map((week, index) => (
                <tr key={index}>
                  {week.map((day, weekday) => {
                    if (!day) return <td key={weekday} className="h-10 sm:h-9" />;
                    const selected = day === date;
                    return (
                      <td key={weekday} role="gridcell" aria-selected={selected} className="h-10 p-0 text-center sm:h-9">
                        <button
                          type="button" tabIndex={day === cursor ? 0 : -1} disabled={!inLimits(day, limits)} aria-label={dayLabel.format(new Date(`${day}T12:00:00Z`))} aria-current={day === today ? 'date' : undefined}
                          onClick={() => {
                            onDate(day);
                            if (mode === 'datetime') slotsRef.current?.querySelector<HTMLElement>('[tabindex="0"]')?.focus({ preventScroll: true });
                          }}
                          className={cn('mx-auto grid h-9 w-9 place-items-center rounded-full text-sm tabular-nums transition-colors disabled:cursor-not-allowed disabled:text-muted disabled:opacity-45',
                            selected ? 'bg-primary font-semibold text-primary-foreground' : 'enabled:hover:bg-sunken',
                            day === today && !selected && 'font-semibold text-accent ring-1 ring-inset ring-primary/60')}
                        >{Number(day.slice(8))}</button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {mode === 'datetime' && (
          <div className="mt-2 flex flex-col gap-2 border-t border-line pt-3 sm:mt-0 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
            <label className="flex items-center gap-2 text-xs font-medium text-muted sm:grid sm:gap-1" htmlFor={timeId}>
              {pt ? 'Horário' : 'Time'}
              <input id={timeId} type="time" value={time} onChange={(event) => { if (event.target.value) onTime(event.target.value, false); }}
                className={cn(controlClass, 'h-9 px-2 tabular-nums [&::-webkit-calendar-picker-indicator]:hidden')} />
            </label>
            <div ref={slotsRef} role="listbox" aria-label={pt ? 'Horários' : 'Times'} className="relative grid h-28 grid-cols-4 content-start gap-1 overflow-y-auto overscroll-contain p-0.5 sm:h-0 sm:min-h-48 sm:grow sm:grid-cols-1">
              {TIME_SLOTS.map((slot) => (
                <button key={slot} type="button" role="option" aria-selected={slot === time} tabIndex={slot === activeSlot ? 0 : -1} onKeyDown={onSlotKey} onClick={() => onTime(slot, true)}
                  className={cn('h-9 rounded-md text-sm tabular-nums transition-colors sm:h-8', slot === time ? 'bg-primary font-semibold text-primary-foreground' : 'hover:bg-sunken')}>{slot}</button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
        <Button type="button" variant="ghost" size="sm" className="text-accent" disabled={!inLimits(today, limits)} onClick={() => onDate(today)}>{pt ? 'Hoje' : 'Today'}</Button>
        <div className="flex gap-1">
          {!required && (date || time) && <Button type="button" variant="ghost" size="sm" className="text-muted" onClick={onClear}>{pt ? 'Limpar' : 'Clear'}</Button>}
          {mode === 'datetime' && <Button type="button" size="sm" onClick={onDone}>{pt ? 'Concluir' : 'Done'}</Button>}
        </div>
      </div>
    </div>
  );
}
