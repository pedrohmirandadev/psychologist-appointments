import type { Metadata } from 'next';
import Link from 'next/link';
import { ChartLine, FileText, ReceiptText } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { EmptyState } from '@/components/ui/empty-state';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { StatStrip } from '@/components/ui/stat-strip';
import type { Closing } from '@/features/clinic/components/billing-workspace';
import { dateSchema } from '@/features/clinic/validation';
import { clientTotals, closingTotals, earnedAppointments, monthlyRevenue, sumPrices, type ReportAppointment } from '@/features/reports/aggregate';
import { receiptHref } from '@/features/reports/receipt';
import { RevenueChart, type RevenuePoint } from '@/features/reports/charts';
import { requireAdminPage } from '@/lib/auth';
import { capitalize, formatCurrency } from '@/lib/format';
import { readAll } from '@/lib/read-all';
import { getRequestLocale } from '@/lib/request-locale';

export const metadata: Metadata = { title: 'Relatórios' };

type Appointment = ReportAppointment & { title: string | null };
type Search = Promise<{ from?: string; to?: string; client?: string }>;

export default async function ReportsPage({ searchParams }: { searchParams?: Search }) {
  const locale = await getRequestLocale();
  const { supabase } = await requireAdminPage();
  const pt = locale === 'pt-BR';
  const params = (await searchParams) ?? {};
  const from = dateSchema.safeParse(params.from).success ? params.from! : '';
  const to = dateSchema.safeParse(params.to).success ? params.to! : '';
  let appointmentsQuery = supabase.from('appointments').select('id,title,client_id,price,status,start_date_time,price_confirmed');
  let closingQuery = supabase.from('client_closings').select('*');
  if (from) {
    appointmentsQuery = appointmentsQuery.gte('start_date_time', from + 'T00:00:00-03:00');
    closingQuery = closingQuery.gte('period', from.slice(0, 7) + '-01');
  }
  if (to) {
    appointmentsQuery = appointmentsQuery.lte('start_date_time', to + 'T23:59:59.999-03:00');
    closingQuery = closingQuery.lte('period', to.slice(0, 7) + '-01');
  }
  if (params.client) {
    appointmentsQuery = appointmentsQuery.eq('client_id', params.client);
    closingQuery = closingQuery.eq('client_id', params.client);
  }
  const [rows, closings, clients] = await Promise.all([
    readAll<Appointment>(appointmentsQuery.order('start_date_time').order('id')),
    readAll<Closing>(closingQuery.order('period').order('id')),
    readAll<{ id: string; full_name: string }>(supabase.from('clients').select('id,full_name').order('full_name').order('id')),
  ]);
  const earned = earnedAppointments(rows);
  const totals = closingTotals(closings);
  const clientMap = new Map(clients.map((client) => [client.id, client.full_name]));
  const chartData: RevenuePoint[] = monthlyRevenue(earned).map(({ month, revenue }) => ({
    label: capitalize(new Date(month + '-01T12:00:00Z').toLocaleDateString(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' }).replace('.', '')), revenue,
  }));
  const byClient = clientTotals(earned, closings);
  const receiptClient = byClient.find(([id, total]) => id === params.client && total.sessions > 0)?.[0];
  const filtered = Boolean(from || to || params.client);

  return (
    <div className="space-y-8">
      <PageHeader
        title={pt ? 'Relatórios' : 'Reports'}
        description={pt ? 'Valores previstos pela agenda e recebimentos registrados nos fechamentos mensais.' : 'Expected session values and receipts recorded in monthly closings.'}
        actions={<>
          <Link href="/billing" className={buttonVariants({ variant: 'secondary' })}><ReceiptText />{pt ? 'Abrir fechamentos' : 'Open closings'}</Link>
          {receiptClient && <Link href={receiptHref(receiptClient, from, to)} className={buttonVariants()}><FileText />{pt ? 'Gerar recibo' : 'Create receipt'}</Link>}
        </>}
      />

      <Card>
        <CardContent className="p-4">
          <form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1.4fr_auto_auto] xl:items-end">
            {/* Keyed by the applied filters so "Limpar" also resets dates picked but kept in the fields. */}
            <DatePicker key={`from-${from}`} mode="date" locale={locale} label={pt ? 'De' : 'From'} name="from" defaultValue={from} />
            <DatePicker key={`to-${to}`} mode="date" locale={locale} label={pt ? 'Até' : 'To'} name="to" defaultValue={to} />
            <Field label={pt ? 'Cliente' : 'Client'}>
              <Select name="client" defaultValue={params.client ?? ''}><option value="">{pt ? 'Todos os clientes' : 'All clients'}</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.full_name}</option>)}</Select>
            </Field>
            <Button type="submit">{pt ? 'Aplicar filtros' : 'Apply filters'}</Button>
            {filtered && <Link href="/reports" className={buttonVariants({ variant: 'ghost' })}>{pt ? 'Limpar' : 'Clear'}</Link>}
          </form>
          <p className="mt-3 text-xs text-muted">{pt ? 'As sessões usam as datas exatas. Recebido e saldo consideram os fechamentos dos meses incluídos, sem dividir pagamentos por dia.' : 'Sessions use exact dates. Received and balance cover closings in the included months, without splitting payments by day.'}</p>
        </CardContent>
      </Card>

      <StatStrip label={pt ? 'Totais do período' : 'Period totals'} items={[
        { label: pt ? 'Atendimentos no período' : 'Sessions in range', value: rows.length },
        { label: pt ? 'Valor confirmado da agenda' : 'Confirmed session value', value: formatCurrency(sumPrices(earned), locale) },
        { label: pt ? 'Recebido nos fechamentos' : 'Received in closings', value: formatCurrency(totals.received, locale) },
        { label: pt ? 'Saldo em aberto' : 'Outstanding balance', value: formatCurrency(totals.outstanding, locale) },
      ]} />

      {rows.some((row) => !row.price_confirmed) && (
        <Notice tone="warning" action={<Link href="/imports?state=imported" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{pt ? 'Revisar' : 'Review'}</Link>}>
          {pt ? 'Há valores importados a confirmar. Eles não entram na receita e não são tratados como sessões gratuitas.' : 'Some imported prices need confirmation. They are not counted as revenue or treated as free sessions.'}
        </Notice>
      )}

      <RevenueChart locale={locale} title={pt ? 'Valor confirmado por mês' : 'Confirmed value by month'} data={chartData} />

      <Card>
        <CardHeader><CardTitle>{pt ? 'Por cliente' : 'By client'}</CardTitle><span className="text-sm text-muted">{pt ? 'Maior saldo primeiro' : 'Largest balance first'}</span></CardHeader>
        {byClient.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-raised text-xs text-muted">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-medium">{pt ? 'Cliente' : 'Client'}</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">{pt ? 'Sessões' : 'Sessions'}</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">{pt ? 'Valor da agenda' : 'Session value'}</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">{pt ? 'Recebido' : 'Received'}</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">{pt ? 'Saldo' : 'Balance'}</th>
                  <th scope="col" className="px-5 py-2.5 text-right font-medium">{pt ? 'Recibo' : 'Receipt'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {byClient.map(([id, total]) => (
                  <tr key={id} className="hover:bg-raised/60">
                    <th scope="row" className="px-5 py-3 font-medium">{clientMap.get(id) ?? (pt ? 'Cliente removido' : 'Removed client')}</th>
                    <td className="px-5 py-3 text-right tabular-nums">{total.sessions}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{formatCurrency(total.expected, locale)}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{formatCurrency(total.received, locale)}</td>
                    <td className={total.due > 0 ? 'px-5 py-3 text-right font-semibold tabular-nums' : 'px-5 py-3 text-right tabular-nums text-muted'}>{formatCurrency(total.due, locale)}</td>
                    <td className="px-5 py-2 text-right">
                      {total.sessions > 0 && <Link href={receiptHref(id, from, to)} aria-label={`${pt ? 'Gerar recibo de' : 'Create receipt for'} ${clientMap.get(id) ?? ''}`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}><FileText />{pt ? 'Gerar recibo' : 'Create receipt'}</Link>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <CardContent><EmptyState compact icon={ChartLine} title={pt ? 'Nada a mostrar neste período' : 'Nothing to show in this range'} description={pt ? 'Sem sessões confirmadas ou fechamentos para os filtros escolhidos.' : 'No confirmed sessions or closings for these filters.'} /></CardContent>}
      </Card>
    </div>
  );
}
