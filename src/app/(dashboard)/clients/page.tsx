import type { Metadata } from 'next';
import { requireAdminPage } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { ClientDirectory } from '@/features/clients/components/client-directory';
import type { Client } from '@/features/clients/types';

export const metadata: Metadata = { title: 'Clientes' };

export default async function ClientsPage() {
  const locale = await getRequestLocale();
  const { supabase } = await requireAdminPage();
  const { data, error } = await supabase.from('clients').select('*').order('full_name');
  if (error) return <p role="alert" className="status-rejected rounded-2xl border p-5 text-sm">{locale === 'pt-BR' ? 'Não foi possível carregar os clientes. Atualize a página para tentar novamente.' : 'Could not load clients. Refresh the page to try again.'}</p>;
  return <ClientDirectory clients={(data ?? []) as Client[]} locale={locale} />;
}
