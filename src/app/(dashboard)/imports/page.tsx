import type { Metadata } from 'next';
import Link from 'next/link';
import { requireAdminPage } from '@/lib/auth';
import { getRequestLocale } from '@/lib/request-locale';
import { ChevronLeft, ChevronRight, FileSpreadsheet } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { PageHeader } from '@/components/ui/page-header';
import { StatStrip } from '@/components/ui/stat-strip';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ImportReview, type ImportEntry, type ImportedAppointment } from '@/features/imports/components/import-review';
import type { ClientOption } from '@/features/clients/types';
import { readAll } from '@/lib/read-all';

export const metadata: Metadata = { title: 'Agenda importada' };

export default async function ImportsPage({ searchParams }: { searchParams: Promise<{ state?: string; page?: string; q?: string }> }) {
  const { supabase } = await requireAdminPage();
  const locale = await getRequestLocale();
  const pt = locale === 'pt-BR';
  const params = await searchParams;
  const state = ['imported', 'note'].includes(params.state ?? '') ? params.state! : 'review';
  const page = Math.max(1, Math.min(1000, Number.parseInt(params.page ?? '1') || 1));
  const search = (params.q ?? '').trim().slice(0, 160);
  let query = supabase.from('agenda_import_entries').select('id,source_cell,original_text,proposed_name,proposed_start,reason,state,appointment_id', { count: 'exact' }).eq('state', state);
  if (search) query = query.ilike('original_text', `%${search.replace(/[\\%_]/g, '\\$&')}%`);
  const [result, clients, { data: batches }, ...counts] = await Promise.all([
    query.order('proposed_start', { nullsFirst: false }).order('source_cell').range((page - 1) * 50, page * 50 - 1),
    readAll<ClientOption>(supabase.from('clients').select('id,full_name,phone,cpf,default_remote_price,default_onsite_price').order('full_name').order('id')),
    supabase.from('agenda_imports').select('id,filename,sheet_name').order('created_at', { ascending: false }),
    ...['imported', 'review', 'note'].map((value) => supabase.from('agenda_import_entries').select('id', { count: 'exact', head: true }).eq('state', value)),
  ]);
  if (result.error || counts.some((value) => value.error)) throw new Error(pt ? 'Não foi possível carregar a importação.' : 'Could not load the import.');
  const entries = (result.data ?? []) as ImportEntry[];
  const ids = entries.flatMap((row) => row.appointment_id ? [row.appointment_id] : []);
  const { data: appointments, error } = ids.length ? await supabase.from('appointments').select('id,client_id,title,start_date_time,duration,price,status,is_remote,modality_confirmed,price_confirmed,location').in('id', ids) : { data: [], error: null };
  if (error) throw new Error(pt ? 'Não foi possível carregar os atendimentos.' : 'Could not load sessions.');
  const link = (next: number) => `/imports?${new URLSearchParams({ state, q: search, page: String(next) })}` as const;
  const labels = pt ? ['Atendimentos importados', 'Precisam de revisão', 'Anotações preservadas'] : ['Imported sessions', 'Need review', 'Preserved notes'];
  const total = result.count ?? 0;
  return <div className="space-y-8">
    <PageHeader title={pt ? 'Agenda importada' : 'Imported agenda'} description={pt ? 'Os horários escritos em cada célula foram usados, não a posição na grade. Duração padrão de 60 minutos. Valor ausente não significa sessão gratuita: confirme o preço antes de fechar o mês.' : 'Times written in each cell were used, not the grid position. Default duration is 60 minutes. A missing price is not a free session: confirm it before closing the month.'} />
    <StatStrip label={pt ? 'Resumo da importação' : 'Import summary'} items={counts.map((count, index) => ({ label: labels[index], value: count.count ?? 0 }))} />
    <Card><CardContent className="p-4">
      <form className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] sm:items-end">
        <Field label={pt ? 'Exibir' : 'Show'}><Select name="state" defaultValue={state}><option value="review">{pt ? 'Precisam de revisão' : 'Need review'}</option><option value="imported">{pt ? 'Atendimentos' : 'Sessions'}</option><option value="note">{pt ? 'Anotações' : 'Notes'}</option></Select></Field>
        <Field label={pt ? 'Buscar no texto original' : 'Search original text'}><Input name="q" type="search" defaultValue={search} /></Field>
        <Button type="submit">{pt ? 'Filtrar' : 'Filter'}</Button>
      </form>
    </CardContent></Card>
    <ImportReview entries={entries} appointments={(appointments ?? []) as ImportedAppointment[]} clients={clients} locale={locale} />
    {total > 50 && <nav aria-label={pt ? 'Paginação' : 'Pagination'} className="flex items-center justify-between gap-3">
      {page > 1 ? <Link href={link(page - 1)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}><ChevronLeft />{pt ? 'Anterior' : 'Previous'}</Link> : <span />}
      <span className="text-sm text-muted">{pt ? `Página ${page} de ${Math.ceil(total / 50)}` : `Page ${page} of ${Math.ceil(total / 50)}`}</span>
      {page * 50 < total ? <Link href={link(page + 1)} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{pt ? 'Próxima' : 'Next'}<ChevronRight /></Link> : <span />}
    </nav>}
    {Boolean(batches?.length) && <section className="border-t border-line pt-5">
      <h2 className="font-display text-sm font-medium">{pt ? 'Arquivos de origem' : 'Source files'}</h2>
      <ul className="mt-2 space-y-1.5 text-sm">{(batches ?? []).map((batch) => <li key={batch.id} className="flex flex-wrap items-center gap-x-3 gap-y-1"><FileSpreadsheet className="h-4 w-4 text-muted" /><span>{batch.filename}</span><span className="text-muted">{batch.sheet_name}</span><a className="font-semibold text-accent hover:underline" href={`/imports/source/${batch.id}`} download>{pt ? 'Baixar auditoria das células' : 'Download cell audit'}</a></li>)}</ul>
    </section>}
  </div>;
}
