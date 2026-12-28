import type { Metadata } from 'next';
import { requireAdminPage } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { readAll } from '@/lib/read-all';
import { ClinicDirectory } from '@/features/clinic/components/clinic-directory';
import { ClientBirthdays } from '@/features/clinic/components/client-birthdays';
import { clientOnlyBirthdays, type ClientBirthdaySource } from '@/features/dashboard/summary';

export const metadata: Metadata = { title: 'Aniversários' };

export default async function BirthdaysPage() {
  const { supabase } = await requireAdminPage();
  const locale = await getRequestLocale();
  const [rows, clients] = await Promise.all([
    readAll<{ id: string; name: string; month: number; day: number; notes: string | null }>(supabase.from('birthday_reminders').select('id,name,month,day,notes').order('month').order('day').order('id')),
    readAll<ClientBirthdaySource>(supabase.from('clients').select('id,full_name,birth_date,birthday_month,birthday_day').order('id')),
  ]);
  return (
    <div className="space-y-10">
      <ClinicDirectory rows={rows} kind="birthday" locale={locale} />
      <ClientBirthdays rows={clientOnlyBirthdays(rows, clients)} locale={locale} />
    </div>
  );
}
