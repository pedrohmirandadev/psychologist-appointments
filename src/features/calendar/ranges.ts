import type { CalendarBlock, CalendarSlice } from './types';

export const WEEKS_PER_PAGE = 2;
const DAY = 86_400_000;

export function addCalendarDays(date: string, days: number) {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function twoWeekRange(date: string) {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  const startDate = addCalendarDays(date, -(day + 6) % 7);
  return { startDate, endDate: addCalendarDays(startDate, WEEKS_PER_PAGE * 7) };
}

export function calendarInstant(date: string) { return new Date(`${date}T00:00:00-03:00`); }

export function mergeCalendarSlices(pages: CalendarSlice[]) {
  return {
    events: [...new Map(pages.flatMap((page) => page.events).map((event) => [event.id, event])).values()],
    blocks: [...new Map(pages.flatMap((page) => page.blocks).map((block) => [block.id, block])).values()],
  };
}

type BlockRow = { id: string; title: string; start_at: string; end_at: string; recurrence_rule: string | null; timezone: string };

function shiftInTimezone(date: Date, days: number, timezone: string) {
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  const wallTime = (instant: Date) => {
    const parts = Object.fromEntries(formatter.formatToParts(instant).map((part) => [part.type, part.value]));
    return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  };
  const target = wallTime(date) + days * DAY;
  let result = target;
  for (let attempt = 0; attempt < 3; attempt++) result += target - wallTime(new Date(result));
  return new Date(result);
}

/** Expand only the requested interval, not a fixed one-year horizon. */
export function expandCalendarBlocks(rows: BlockRow[], rangeStart: Date, rangeEnd: Date): CalendarBlock[] {
  return rows.flatMap((row) => {
    const firstStart = new Date(row.start_at);
    const firstEnd = new Date(row.end_at);
    const duration = firstEnd.getTime() - firstStart.getTime();
    const step = row.recurrence_rule === 'FREQ=DAILY' ? 1 : row.recurrence_rule === 'FREQ=WEEKLY' ? 7 : 0;
    if (!step) return firstStart < rangeEnd && firstEnd > rangeStart ? [{ id: row.id, title: row.title, start: firstStart, end: firstEnd }] : [];
    const earliest = Math.max(0, Math.floor((rangeStart.getTime() - firstStart.getTime() - duration) / DAY) - 2);
    const aligned = earliest - earliest % step;
    const result: CalendarBlock[] = [];
    for (let offset = aligned; ; offset += step) {
      const start = shiftInTimezone(firstStart, offset, row.timezone);
      if (start >= rangeEnd) break;
      const end = new Date(start.getTime() + duration);
      if (end > rangeStart) result.push({ id: `${row.id}-${offset}`, title: row.title, start, end });
      if (result.length > 2000) throw new Error('Too many overlapping recurring blocks.');
    }
    return result;
  });
}
