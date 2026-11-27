import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import CalendarShell from '@/components/calendar/calendar-shell';
import { getCurrentProfile } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { clinicDate } from '@/lib/clinic-date';
import { readCalendarData } from '@/features/calendar/queries';
import { twoWeekRange } from '@/features/calendar/ranges';
import type { CalendarView } from '@/features/calendar/types';

export const metadata: Metadata = { title: 'Calendário' };

export default async function CalendarPage({ searchParams }: { searchParams?: Promise<{ view?: string }> }) {
  const locale = await getRequestLocale();
  const params = (await searchParams) ?? {};
  const initialView: CalendarView = params.view === 'day' || params.view === 'month' || params.view === 'continuous' ? params.view : 'week';
  const { supabase, user, profile } = await getCurrentProfile();
  if (!user) redirect('/login');
  const range = initialView === 'continuous' ? twoWeekRange(clinicDate()) : undefined;
  const data = await readCalendarData(supabase, locale, range);
  return <CalendarShell locale={locale} initialView={initialView} initialEvents={data.events} initialBlocked={data.blocks}
    initialContinuousPage={range ? { ...range, events: data.events, blocks: data.blocks } : undefined}
    filterOptions={data.filterOptions} canManage={profile?.role === 'admin'} />;
}
