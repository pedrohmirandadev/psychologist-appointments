import { CLINIC_TIMEZONE } from './clinic-date';
import type { Locale } from './i18n';

type DateInput = string | number | Date;
const toDate = (value: DateInput) => (value instanceof Date ? value : new Date(value));

export function formatCurrency(value: number | string | null | undefined, locale: Locale, options: { compact?: boolean } = {}) {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'BRL',
    ...(options.compact ? { maximumFractionDigits: 0 } : {}),
  }).format(Number.isFinite(amount) ? amount : 0);
}

/** 24-hour clock time in the clinic time zone. */
export function formatClinicTime(value: DateInput, locale: Locale) {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: CLINIC_TIMEZONE }).format(toDate(value));
}

export function formatClinicTimeRange(start: DateInput, end: DateInput, locale: Locale) {
  return `${formatClinicTime(start, locale)}–${formatClinicTime(end, locale)}`;
}

const DATE_STYLES = {
  long: { weekday: 'long', day: 'numeric', month: 'long' },
  medium: { day: 'numeric', month: 'short', year: 'numeric' },
  short: { day: '2-digit', month: '2-digit' },
  weekday: { weekday: 'short', day: 'numeric', month: 'short' },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

export function formatClinicDate(value: DateInput, locale: Locale, style: keyof typeof DATE_STYLES = 'medium') {
  return new Intl.DateTimeFormat(locale, { ...DATE_STYLES[style], timeZone: CLINIC_TIMEZONE }).format(toDate(value));
}

/** Calendar date strings (YYYY-MM-DD) carry no time zone, so render them at UTC noon to avoid day drift. */
export function formatPlainDate(date: string, locale: Locale, style: keyof typeof DATE_STYLES = 'medium') {
  return new Intl.DateTimeFormat(locale, { ...DATE_STYLES[style], timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}

/** Day number and short month for a date badge, in the clinic time zone. */
export function clinicDateParts(value: DateInput, locale: Locale) {
  const parts = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', weekday: 'short', timeZone: CLINIC_TIMEZONE }).formatToParts(toDate(value));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value.replace('.', '') ?? '';
  return { day: get('day'), month: get('month'), weekday: get('weekday') };
}

export function capitalize(text: string) {
  return text ? text.charAt(0).toLocaleUpperCase() + text.slice(1) : text;
}

/** Up to two initials for avatars ("Ana Maria Souza" → "AS"). */
export function initials(name: string | null | undefined) {
  const local = (name ?? '').trim().split('@')[0];
  const words = local.split(/[\s._-]+/).filter(Boolean);
  if (!words.length) return '?';
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : '';
  return (first + last).toLocaleUpperCase();
}
