'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardCopy, FileText, LoaderCircle, Plus, ReceiptText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Field, FormActions } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { MoneyInput } from '@/components/ui/money-input';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { Select } from '@/components/ui/select';
import { StatStrip } from '@/components/ui/stat-strip';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import { createClosingAction, saveReceiptAction } from '../actions';
import { billingTotals, closingSummaryText, outstandingAmount, suggestedDueDate } from '../billing';

export type Closing = { id: string; client_id: string; period: string; sessions: { id: string; date: string; price: number; title: string | null; is_remote: boolean; modality_confirmed: boolean }[]; session_count: number; total: number; paid_amount: number; paid_at: string | null; bank: string | null; invoice_required: boolean; invoice_number: string | null; notes: string | null };

export function BillingWorkspace({ closings, clients, period, locale }: { closings: Closing[]; clients: { id: string; full_name: string; billing_day: number | null }[]; period: string; locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<Closing | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const names = new Map(clients.map((client) => [client.id, client.full_name]));
  const totals = billingTotals(closings);
  const monthLabel = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${period}T12:00:00Z`));
  const money = (value: number | string) => formatCurrency(value, locale);

  return (
    <div className="space-y-8">
      <PageHeader title={pt ? 'Fechamentos e notas' : 'Closings and invoices'}
        description={pt ? 'Consolide as sessões do mês por cliente e registre pagamentos, banco e número da nota. Este controle não emite nota fiscal nem marca sessões como pagas por conta própria.' : 'Consolidate each client’s monthly sessions and record payments, bank and invoice numbers. This tracker does not issue tax invoices or mark sessions as paid on its own.'} />

      <Card className="grid gap-4 p-4 lg:grid-cols-2 lg:divide-x lg:divide-line">
        <form className="flex items-end gap-3">
          <Field label={pt ? 'Mês das sessões' : 'Session month'} className="flex-1"><Input type="month" name="month" required defaultValue={period.slice(0, 7)} /></Field>
          <Button type="submit" variant="secondary">{pt ? 'Exibir' : 'Show'}</Button>
        </form>
        <form className="flex items-end gap-3 lg:pl-4" onSubmit={(event) => {
          event.preventDefault();
          const clientId = String(new FormData(event.currentTarget).get('clientId'));
          setError(''); setMessage('');
          startTransition(async () => {
            try { await createClosingAction({ clientId, period }); setMessage(pt ? 'Fechamento gerado. As sessões e os valores ficam preservados.' : 'Closing created. Sessions and prices are preserved.'); router.refresh(); }
            catch (cause) { setError(cause instanceof Error ? cause.message : (pt ? 'Não foi possível gerar o fechamento.' : 'Could not create the closing.')); }
          });
        }}>
          <Field label={pt ? `Gerar fechamento de ${monthLabel} para` : `Create ${monthLabel} closing for`} className="flex-1">
            <Select required name="clientId" disabled={pending}><option value="">{pt ? 'Escolha um cliente' : 'Choose a client'}</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.full_name}</option>)}</Select>
          </Field>
          <Button type="submit" disabled={pending}>{pending && !editing ? <LoaderCircle className="animate-spin" /> : <Plus />}{pt ? 'Gerar' : 'Create'}</Button>
        </form>
      </Card>

      {error && !editing && <Notice tone="danger">{error}</Notice>}
      {message && <Notice tone="success">{message}</Notice>}

      <StatStrip label={pt ? 'Totais do mês' : 'Month totals'} items={[
        { label: pt ? 'Total fechado' : 'Closed total', value: money(totals.total), hint: `${totals.sessions} ${pt ? 'sessões' : 'sessions'}` },
        { label: pt ? 'Recebido' : 'Received', value: money(totals.paid) },
        { label: pt ? 'Em aberto' : 'Outstanding', value: money(totals.outstanding) },
      ]} />

      {closings.length ? (
        <div className="space-y-3">
          {closings.map((row) => {
            const outstanding = outstandingAmount(row);
            const due = suggestedDueDate(row.period, clients.find((client) => client.id === row.client_id)?.billing_day);
            const paid = outstanding <= 0;
            return (
              <Card key={row.id} className="overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-medium">{names.get(row.client_id) ?? (pt ? 'Cliente' : 'Client')}</h2>
                      <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold', paid ? 'status-approved' : 'status-pending')}>
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--dot)]" />{paid ? (pt ? 'Pago' : 'Paid') : (pt ? 'Em aberto' : 'Outstanding')}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {row.session_count} {pt ? (row.session_count === 1 ? 'sessão' : 'sessões') : (row.session_count === 1 ? 'session' : 'sessions')}
                      {row.bank ? `, ${row.bank}` : ''}
                      {due && <>{pt ? '. Cobrança sugerida em ' : '. Suggested collection on '}<span className="tabular-nums">{due.toLocaleDateString(locale, { timeZone: 'UTC' })}</span></>}
                    </p>
                  </div>
                  <dl className="grid grid-cols-3 gap-6 text-right">
                    <div><dt className="text-xs text-muted">{pt ? 'Total' : 'Total'}</dt><dd className="mt-0.5 font-display font-medium tabular-nums">{money(row.total)}</dd></div>
                    <div><dt className="text-xs text-muted">{pt ? 'Recebido' : 'Received'}</dt><dd className="mt-0.5 font-display font-medium tabular-nums">{money(row.paid_amount)}</dd></div>
                    <div><dt className="text-xs text-muted">{pt ? 'Saldo' : 'Balance'}</dt><dd className={cn('mt-0.5 font-display font-medium tabular-nums', !paid && 'text-[hsl(var(--status-pending-text))]')}>{money(outstanding)}</dd></div>
                  </dl>
                </div>
                <details className="group border-t border-line">
                  <summary className="cursor-pointer list-none px-5 py-2.5 text-sm font-medium text-accent hover:bg-raised [&::-webkit-details-marker]:hidden">
                    <span className="group-open:hidden">{pt ? 'Ver datas e valores das sessões' : 'Show session dates and prices'}</span>
                    <span className="hidden group-open:inline">{pt ? 'Ocultar sessões' : 'Hide sessions'}</span>
                  </summary>
                  <ul className="divide-y divide-line border-t border-line bg-raised/50 px-5">
                    {row.sessions.map((session) => (
                      <li key={session.id} className="flex justify-between gap-3 py-2 text-sm">
                        <span><span className="tabular-nums">{new Date(session.date).toLocaleDateString(locale, { timeZone: 'America/Sao_Paulo' })}</span><span className="ml-2 text-muted">{session.modality_confirmed ? (session.is_remote ? (pt ? 'Online' : 'Remote') : (pt ? 'Presencial' : 'On-site')) : (pt ? 'Formato a confirmar' : 'Format to confirm')}</span></span>
                        <span className="font-semibold tabular-nums">{money(session.price)}</span>
                      </li>
                    ))}
                  </ul>
                </details>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-raised/40 px-5 py-3">
                  <p className="flex items-center gap-2 text-sm text-muted"><FileText className="h-4 w-4" />{row.invoice_number ? `${pt ? 'NF' : 'Invoice'} ${row.invoice_number}` : row.invoice_required ? (pt ? 'Nota fiscal pendente' : 'Invoice pending') : (pt ? 'Nota não solicitada' : 'Invoice not requested')}</p>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={async () => {
                      setError('');
                      try { await navigator.clipboard.writeText(closingSummaryText(row, names.get(row.client_id) ?? '', locale)); setMessage(pt ? 'Resumo copiado. Nenhuma mensagem foi enviada.' : 'Summary copied. No message was sent.'); }
                      catch { setError(pt ? 'O navegador não permitiu copiar.' : 'The browser did not allow copying.'); }
                    }}><ClipboardCopy />{pt ? 'Copiar resumo' : 'Copy summary'}</Button>
                    <Button type="button" size="sm" variant="secondary" onClick={() => { setEditing(row); setError(''); }}>{pt ? 'Registrar pagamento e nota' : 'Record payment and invoice'}</Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : <EmptyState icon={ReceiptText} title={pt ? 'Nenhum fechamento neste mês' : 'No closings this month'} description={pt ? 'Gere um fechamento a partir das sessões aprovadas ou concluídas com valor confirmado.' : 'Create a closing from approved or completed sessions with a confirmed price.'} />}

      {editing && (
        <Dialog open busy={pending} onClose={() => setEditing(null)} title={pt ? 'Pagamento e nota fiscal' : 'Payment and invoice'} description={names.get(editing.client_id)} titleId="closing-receipt" closeLabel={pt ? 'Fechar' : 'Close'}>
          <form className="space-y-5" onSubmit={(event) => {
            event.preventDefault();
            const data = Object.fromEntries(new FormData(event.currentTarget));
            setError('');
            startTransition(async () => {
              try { await saveReceiptAction({ ...data, id: editing.id }); setEditing(null); setMessage(pt ? 'Pagamento registrado.' : 'Payment recorded.'); router.refresh(); }
              catch (cause) { setError(cause instanceof Error ? cause.message : (pt ? 'Não foi possível salvar.' : 'Could not save.')); }
            });
          }}>
            <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
              <Field label={pt ? 'Total recebido até agora' : 'Total received so far'} required hint={`${pt ? 'Total do fechamento' : 'Closing total'}: ${money(editing.total)}`}>
                <MoneyInput required name="paidAmount" max={Number(editing.total)} defaultValue={Number(editing.paid_amount)} />
              </Field>
              <DatePicker mode="date" locale={locale} name="paidAt" label={pt ? 'Data do pagamento' : 'Payment date'} hint={pt ? 'Obrigatória se houver valor recebido.' : 'Required when an amount was received.'} defaultValue={editing.paid_at ?? ''} />
              <Field label={pt ? 'Banco ou forma de pagamento' : 'Bank or payment method'}><Input name="bank" maxLength={100} defaultValue={editing.bank ?? ''} /></Field>
              <Field label={pt ? 'Número da NF já emitida' : 'Issued invoice number'}><Input name="invoiceNumber" maxLength={100} defaultValue={editing.invoice_number ?? ''} /></Field>
              <Field label={pt ? 'Observações' : 'Notes'} className="sm:col-span-2"><Textarea name="notes" rows={2} maxLength={2000} defaultValue={editing.notes ?? ''} /></Field>
            </fieldset>
            {error && <Notice tone="danger">{error}</Notice>}
            <FormActions>
              <Button type="button" variant="secondary" disabled={pending} onClick={() => setEditing(null)}>{pt ? 'Cancelar' : 'Cancel'}</Button>
              <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="animate-spin" />}{pending ? (pt ? 'Salvando…' : 'Saving…') : (pt ? 'Salvar pagamento' : 'Save payment')}</Button>
            </FormActions>
          </form>
        </Dialog>
      )}
    </div>
  );
}
