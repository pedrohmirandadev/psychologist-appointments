import type { Metadata } from 'next';
import { requireAdminPage } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { readAll } from '@/lib/read-all';
import { clinicDate } from '@/lib/clinic-date';
import { BillingWorkspace, type Closing } from '@/features/clinic/components/billing-workspace';

export const metadata: Metadata = { title: 'Fechamentos e notas' };

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { supabase } = await requireAdminPage();
  const locale = await getRequestLocale();
  const { month } = await searchParams;
  const period = `${month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : clinicDate().slice(0, 7)}-01`;
  const [closings, clients] = await Promise.all([
    readAll<Closing>(supabase.from('client_closings').select('*').eq('period', period).order('created_at').order('id')),
    readAll<{ id: string; full_name: string; billing_day: number | null }>(supabase.from('clients').select('id,full_name,billing_day').order('full_name').order('id')),
  ]);
  return <BillingWorkspace closings={closings} clients={clients} period={period} locale={locale} />;
}
