import Link from 'next/link';
import { Cake, MapPin } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { clinicDate, weekBirthdays } from '@/lib/clinic-date';
import { capitalize, formatPlainDate } from '@/lib/format';
import type { Locale } from '@/lib/i18n';

type Birthday = { id: string; name: string; month: number; day: number };
type Onsite = { id: string; date: string; start_time: string; end_time: string; location: string };

export function WeeklyReminders({ birthdays, onsite, locale }: { birthdays: Birthday[]; onsite: Onsite[]; locale: Locale }) {
  const pt = locale === 'pt-BR';
  const people = weekBirthdays(birthdays);
  const today = clinicDate();
  const upcoming = onsite.filter((day) => day.date >= today).slice(0, 4);
  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2"><Cake className="h-4 w-4 text-accent" strokeWidth={1.8} /><CardTitle>{pt ? 'Aniversários da semana' : 'Birthdays this week'}</CardTitle></div>
          <Link href="/birthdays" className="text-sm font-semibold text-accent hover:underline">{pt ? 'Gerenciar' : 'Manage'}</Link>
        </CardHeader>
        <CardContent className="py-2">
          {people.length ? (
            <ul className="divide-y divide-line">
              {people.map((person) => (
                <li key={person.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="truncate text-sm font-medium">{person.name}</span>
                  <span className={person.isToday ? 'shrink-0 rounded-full bg-sage/15 px-2 py-0.5 text-xs font-semibold text-accent' : 'shrink-0 text-xs tabular-nums text-muted'}>
                    {person.isToday ? (pt ? 'Hoje' : 'Today') : capitalize(formatPlainDate(person.date, locale, 'weekday'))}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="py-4 text-sm text-muted">{pt ? 'Nenhum aniversário de segunda a domingo.' : 'No birthdays from Monday to Sunday.'}</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-accent" strokeWidth={1.8} /><CardTitle>{pt ? 'Próximos dias presenciais' : 'Upcoming on-site days'}</CardTitle></div>
          <Link href="/availability" className="text-sm font-semibold text-accent hover:underline">{pt ? 'Configurar' : 'Configure'}</Link>
        </CardHeader>
        <CardContent className="py-2">
          {upcoming.length ? (
            <ul className="divide-y divide-line">
              {upcoming.map((day) => (
                <li key={day.id} className="py-2.5">
                  <p className="text-sm font-medium">{capitalize(formatPlainDate(day.date, locale, 'weekday'))}<span className="ml-2 tabular-nums text-muted">{day.start_time.slice(0, 5)}–{day.end_time.slice(0, 5)}</span></p>
                  <p className="mt-0.5 truncate text-sm text-muted">{day.location}</p>
                </li>
              ))}
            </ul>
          ) : <p className="py-4 text-sm text-muted">{pt ? 'Defina datas e local dos próximos atendimentos presenciais.' : 'Set dates and a location for upcoming on-site sessions.'}</p>}
        </CardContent>
      </Card>
    </>
  );
}
