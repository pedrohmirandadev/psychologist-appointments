import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, FileText } from 'lucide-react';
import { z } from 'zod';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { Notice } from '@/components/ui/notice';
import { dateSchema } from '@/features/clinic/validation';
import { PrintButton } from '@/features/reports/components/print-button';
import { ReceiptDocument, type ReceiptClient } from '@/features/reports/components/receipt-document';
import { buildReceipt, receiptRange, type ReceiptAppointment, type ReceiptClosing } from '@/features/reports/receipt';
import { requireAdminPage } from '@/lib/auth';
import { clinicDate } from '@/lib/clinic-date';
import { CLINIC_ISSUER, issuerIsComplete } from '@/lib/clinic-issuer';
import { readAll } from '@/lib/read-all';
import { getRequestLocale } from '@/lib/request-locale';
import './receipt.css';

export const metadata: Metadata = { title: 'Recibo' };

type Search = Promise<{ from?: string; to?: string; client?: string }>;

export default async function ReceiptPage({ searchParams }: { searchParams: Search }) {
  const { supabase } = await requireAdminPage();
  const pt = (await getRequestLocale()) === 'pt-BR';
  const params = await searchParams;
  const clientId = z.string().uuid().safeParse(params.client);
  if (!clientId.success) notFound();
  const from = dateSchema.safeParse(params.from).success ? params.from! : '';
  const to = dateSchema.safeParse(params.to).success ? params.to! : '';

  // Same boundaries as the report, so both show the same sessions.
  let appointmentsQuery = supabase.from('appointments').select('id,client_id,price,status,start_date_time,price_confirmed,duration,appointment_type_id,is_remote,modality_confirmed').eq('client_id', clientId.data);
  let closingQuery = supabase.from('client_closings').select('id,period,sessions,total,paid_amount,paid_at,bank,invoice_number').eq('client_id', clientId.data);
  if (from) {
    appointmentsQuery = appointmentsQuery.gte('start_date_time', from + 'T00:00:00-03:00');
    closingQuery = closingQuery.gte('period', from.slice(0, 7) + '-01');
  }
  if (to) {
    appointmentsQuery = appointmentsQuery.lte('start_date_time', to + 'T23:59:59.999-03:00');
    closingQuery = closingQuery.lte('period', to.slice(0, 7) + '-01');
  }
  const [{ data: client, error }, rows, closings, services] = await Promise.all([
    supabase.from('clients').select('full_name,cpf,phone,email,address').eq('id', clientId.data).maybeSingle<ReceiptClient>(),
    readAll<ReceiptAppointment>(appointmentsQuery.order('start_date_time').order('id')),
    readAll<ReceiptClosing>(closingQuery.order('period').order('id')),
    readAll<{ id: string; name: string }>(supabase.from('appointment_types').select('id,name').order('id')),
  ]);
  if (error) throw new Error(error.message);
  if (!client) notFound();

  const receipt = buildReceipt(rows, closings);
  const back = new URLSearchParams({ client: clientId.data, ...(from && { from }), ...(to && { to }) });
  const small = buttonVariants({ variant: 'secondary', size: 'sm' });

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen focus:outline-none">
      <div className="receipt-toolbar mx-auto max-w-[210mm] space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/reports?${back}`} className={buttonVariants({ variant: 'ghost' })}><ArrowLeft />{pt ? 'Voltar ao relatório' : 'Back to the report'}</Link>
          {receipt.sessions.length > 0 && <PrintButton>{pt ? 'Imprimir ou salvar PDF' : 'Print or save as PDF'}</PrintButton>}
        </div>
        {receipt.sessions.length > 0 && !receipt.payments.length && (
          <Notice tone="warning" action={<Link href="/billing" className={small}>{pt ? 'Abrir fechamentos' : 'Open closings'}</Link>}>
            {pt ? 'Não há pagamento registrado para estes atendimentos, então o documento sai como demonstrativo. Registre o pagamento no fechamento do mês para gerar o recibo.' : 'No payment is recorded for these sessions, so this is a statement. Record the payment in the monthly closing to get a receipt.'}
          </Notice>
        )}
        {receipt.payments.some((payment) => payment.applied === 0) && (
          <Notice tone="warning">{pt
            ? 'Há um pagamento parcial de um mês que não está inteiro neste período. Como não dá para saber quais atendimentos ele cobre, o valor ficou fora do total recebido. Volte ao relatório e escolha o mês inteiro para incluí-lo.'
            : 'A partial payment belongs to a month that is only partly in this range. Which sessions it covers is unknown, so it is not in the received total. Go back and choose the whole month to include it.'}</Notice>
        )}
        {receipt.leftOut > 0 && (
          <Notice tone="warning">{pt
            ? `${receipt.leftOut} atendimento(s) do período ficaram de fora por estarem pendentes ou sem valor confirmado.`
            : `${receipt.leftOut} session(s) in this range were left out: pending or without a confirmed price.`}</Notice>
        )}
        {!issuerIsComplete(CLINIC_ISSUER) && (
          <Notice>{pt ? 'Faltam dados de quem emite (nome, CPF ou CNPJ e CRP). Eles ainda não aparecem no documento.' : 'Issuer details (name, CPF or CNPJ, and CRP) are missing and do not appear in the document yet.'}</Notice>
        )}
      </div>
      {receipt.sessions.length
        ? <ReceiptDocument issuer={CLINIC_ISSUER} client={client} receipt={receipt} services={new Map(services.map((service) => [service.id, service.name]))} range={receiptRange(from, to, receipt.sessions)} issuedOn={clinicDate()} />
        : <div className="mx-auto max-w-[210mm] p-4"><EmptyState icon={FileText} title={pt ? 'Nenhum atendimento para o recibo' : 'No sessions for this receipt'} description={pt ? 'Entram atendimentos aprovados ou concluídos, com valor confirmado, no período escolhido.' : 'Approved or completed sessions with a confirmed price in the chosen range are listed.'} /></div>}
    </main>
  );
}
