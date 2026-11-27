'use server';
import { getCurrentProfile } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { dateSchema } from '@/features/clinic/validation';
import { readCalendarWeeks } from './queries';

export async function loadCalendarWeeksAction(input: unknown) {
  const locale = await getRequestLocale();
  const parsed = dateSchema.refine((date) => date >= '1900-01-01' && date <= '9998-12-01').safeParse(input);
  if (!parsed.success) throw new Error(locale === 'pt-BR' ? 'Informe uma data válida para carregar a agenda.' : 'Enter a valid date to load the calendar.');
  const { supabase, user } = await getCurrentProfile();
  if (!user) throw new Error(locale === 'pt-BR' ? 'Sua sessão expirou. Entre novamente para continuar.' : 'Your session expired. Sign in again to continue.');
  // Use the authenticated client; RLS still limits client accounts to their own appointments.
  return readCalendarWeeks(supabase, locale, parsed.data);
}
