import type { Metadata } from 'next';
import { requireAdminPage } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { readAll } from '@/lib/read-all';
import { ClinicDirectory } from '@/features/clinic/components/clinic-directory';

export const metadata: Metadata = { title: 'Aniversários' };

export default async function BirthdaysPage() {
  const { supabase } = await requireAdminPage();
  const locale = await getRequestLocale();
  const rows = await readAll<{ id: string; name: string; month: number; day: number; notes: string | null }>(supabase.from('birthday_reminders').select('id,name,month,day,notes').order('month').order('day').order('id'));
  return <ClinicDirectory rows={rows} kind="birthday" locale={locale} />;
}
