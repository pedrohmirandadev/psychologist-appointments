/**
 * Pure date helpers for the date picker. Dates are plain "yyyy-MM-dd" strings; UTC is used only as a
 * calendar calculator, so the browser time zone never shifts a day.
 */
export type PickerMode = 'date' | 'datetime';
export type PickerLocale = 'pt-BR' | 'en-US';
export type DateLimits = { min?: string; max?: string };

const pad = (value: number, size = 2) => String(value).padStart(size, '0');
export const datePart = (value: string) => value.slice(0, 10);
export const timePart = (value: string) => value.slice(11, 16);
export const dateParts = (date: string) => ({ year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) });
const utc = (date: string) => { const { year, month, day } = dateParts(date); return new Date(Date.UTC(year, month - 1, day)); };

export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

export function makeDate(year: number, month: number, day: number) {
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return '';
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

export function addDays(date: string, amount: number) {
  const next = utc(date);
  next.setUTCDate(next.getUTCDate() + amount);
  return next.toISOString().slice(0, 10);
}

/** Moves by whole months, keeping the day when it exists (31 Jan + 1 = 28/29 Feb). */
export function addMonths(date: string, amount: number) {
  const { year, month, day } = dateParts(date);
  const index = year * 12 + month - 1 + amount;
  const targetYear = Math.floor(index / 12);
  const targetMonth = index % 12 + 1;
  return `${pad(targetYear, 4)}-${pad(targetMonth)}-${pad(Math.min(day, daysInMonth(targetYear, targetMonth)))}`;
}

/** 0 = Monday … 6 = Sunday. */
export const weekdayIndex = (date: string) => (utc(date).getUTCDay() + 6) % 7;

export const inLimits = (date: string, { min, max }: DateLimits) => (!min || date >= min) && (!max || date <= max);
export const clampDate = (date: string, { min, max }: DateLimits) => (min && date < min ? min : max && date > max ? max : date);

/** Six weeks starting on Monday; null fills the days outside the month. */
export function monthWeeks(date: string) {
  const { year, month } = dateParts(date);
  const offset = weekdayIndex(`${date.slice(0, 8)}01`);
  const total = daysInMonth(year, month);
  return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (_, weekday) => {
    const day = week * 7 + weekday - offset + 1;
    return day >= 1 && day <= total ? `${date.slice(0, 8)}${pad(day)}` : null;
  }));
}

/** Text the person edits: "15/03/2027" or "15/03/2027 14:30" (month first in en-US). */
export function editableText(value: string, locale: PickerLocale) {
  if (!value) return '';
  const [year, month, day] = datePart(value).split('-');
  const date = locale === 'pt-BR' ? `${day}/${month}/${year}` : `${month}/${day}/${year}`;
  return timePart(value) ? `${date} ${timePart(value)}` : date;
}

/** Text shown when the field is not being edited. */
export function friendlyText(value: string, locale: PickerLocale) {
  if (!value) return '';
  const time = timePart(value);
  const date = new Intl.DateTimeFormat(locale, time
    ? { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }
    : { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(utc(value));
  return time ? `${date}, ${time}` : date;
}

/** Adds separators while digits are typed; "1/" becomes "01/". */
export function maskDateText(raw: string, mode: PickerMode, locale: PickerLocale) {
  const iso = raw.trim().match(/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2})?/);
  if (iso) return editableText(mode === 'date' ? datePart(iso[0]) : iso[0], locale);
  const sizes = mode === 'date' ? [2, 2, 4] : [2, 2, 4, 2, 2];
  const separators = ['', '/', '/', ' ', ':'];
  const groups = [''];
  for (const char of raw) {
    const last = groups.length - 1;
    const hasNext = last < sizes.length - 1;
    if (/\d/.test(char)) {
      if (groups[last].length < sizes[last]) groups[last] += char;
      else if (hasNext) groups.push(char);
    } else if (groups[last] && hasNext) {
      if (sizes[last] === 2) groups[last] = groups[last].padStart(2, '0');
      groups.push('');
    }
  }
  return groups.map((group, index) => separators[index] + group).join('');
}

export type ParsedText = { value: string; problem: null | 'invalid' | 'time' | 'min' | 'max' };

/**
 * `final` is used when the person leaves the field or presses Enter: only then "90" is read as 1990 and
 * "9" as 09:00, because while typing they may be the start of something longer.
 */
export function parseDateText(text: string, options: DateLimits & { mode: PickerMode; locale: PickerLocale; final?: boolean; today: string }): ParsedText {
  const trimmed = text.trim();
  if (!trimmed) return { value: '', problem: null };
  const invalid: ParsedText = { value: '', problem: 'invalid' };
  const match = trimmed.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:[ ,T]+(\d{1,2})(?::(\d{0,2}))?)?$/);
  if (!match) return invalid;
  const [day, month] = options.locale === 'pt-BR' ? [Number(match[1]), Number(match[2])] : [Number(match[2]), Number(match[1])];
  let year = Number(match[3]);
  if (match[3].length === 2) {
    if (!options.final) return invalid;
    const latest = options.max ? dateParts(options.max).year : dateParts(options.today).year + 20;
    year += 2000 + year > latest ? 1900 : 2000;
  }
  const date = makeDate(year, month, day);
  if (!date) return invalid;
  if (options.min && date < options.min) return { value: '', problem: 'min' };
  if (options.max && date > options.max) return { value: '', problem: 'max' };
  if (options.mode === 'date') return match[4] ? invalid : { value: date, problem: null };
  if (!match[4]) return { value: '', problem: 'time' };
  const minutes = match[5] ?? '';
  if (!options.final && (match[4].length < 2 || minutes.length < 2)) return { value: '', problem: 'time' };
  if (Number(match[4]) > 23 || Number(minutes) > 59 || minutes.length === 1) return invalid;
  return { value: `${date}T${pad(Number(match[4]))}:${pad(Number(minutes))}`, problem: null };
}

/** Every 30 minutes from 07:00 to 21:00. */
export const TIME_SLOTS = Array.from({ length: 29 }, (_, index) => `${pad(7 + Math.floor(index / 2))}:${index % 2 ? '30' : '00'}`);
