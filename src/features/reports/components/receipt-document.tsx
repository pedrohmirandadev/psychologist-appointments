/* eslint-disable @next/next/no-img-element -- a plain image is always loaded before printing */
import type { ClinicIssuer } from '@/lib/clinic-issuer';
import { CLINIC_TIMEZONE } from '@/lib/clinic-date';
import { formatClinicTime, formatCurrency } from '@/lib/format';
import { formatCpf, type buildReceipt, type ReceiptAppointment } from '../receipt';

export type ReceiptClient = { full_name: string; cpf: string | null; phone: string | null; email: string | null; address: string | null };

const plainDate = (date: string) => date.split('-').reverse().join('/');
const sessionDate = (value: string) => new Date(value).toLocaleDateString('pt-BR', { timeZone: CLINIC_TIMEZONE });
const month = (period: string) => `${period.slice(5, 7)}/${period.slice(0, 4)}`;
const money = (value: number | string) => formatCurrency(value, 'pt-BR');

function Band({ children }: { children: React.ReactNode }) {
  return <h2 className="receipt-band">{children}</h2>;
}
function Line({ label, children }: { label: string; children?: React.ReactNode }) {
  return children ? <p><strong>{label}:</strong> {children}</p> : null;
}

/** The printed document is always in Portuguese and black on white, whatever the app's language or theme. */
export function ReceiptDocument({ issuer, client, receipt, services, range, issuedOn }: {
  issuer: ClinicIssuer; client: ReceiptClient; receipt: ReturnType<typeof buildReceipt<ReceiptAppointment>>;
  services: Map<string, string>; range: { from: string; to: string }; issuedOn: string;
}) {
  const { sessions, payments, total, received, balance } = receipt;
  const paid = received > 0;
  const cpf = formatCpf(client.cpf);
  const period = `${plainDate(range.from)} a ${plainDate(range.to)}`;
  return (
    <article className="receipt" lang="pt-BR">
      <header className="receipt-header">
        <img src="/branding/visao-sistemica-logo-trimmed.png" alt="" width={65} height={80} />
        <div className="receipt-issuer">
          <p><strong>{issuer.name || issuer.brand}</strong></p>
          {issuer.name && <p>{issuer.brand}</p>}
          {(issuer.document || issuer.registration) && <p>{[issuer.document, issuer.registration].filter(Boolean).join(' · ')}</p>}
          <p>{issuer.address}</p>
          {issuer.phone && <p>{issuer.phone}</p>}
        </div>
        <div className="receipt-title">
          <h1>{paid ? 'Recibo' : 'Demonstrativo'}</h1>
          <p>Emitido em {plainDate(issuedOn)}</p>
        </div>
      </header>

      <Band>Dados do Paciente</Band>
      <Line label="Nome">{client.full_name}</Line>
      <Line label="CPF">{cpf}</Line>
      <Line label="Telefone">{client.phone}</Line>
      <Line label="E-mail">{client.email}</Line>
      <Line label="Endereço">{client.address}</Line>

      <Band>Período</Band>
      <p><mark><strong>Atendimentos de:</strong> {period}</mark></p>

      <Band>Pagamento</Band>
      {payments.length ? payments.map((payment) => (
        <div key={payment.id} className="receipt-payment">
          <Line label={`Fechamento ${month(payment.period)}`}>
            {payment.paid >= payment.total ? `${money(payment.paid)} (quitado)` : `${money(payment.paid)} de ${money(payment.total)} (parcial)`}
            {payment.coversOthers && ' — inclui atendimentos fora desta lista'}
            {payment.applied === 0 && '; valor não incluído no total recebido abaixo'}
          </Line>
          <Line label="Data do pagamento">{payment.paidAt && plainDate(payment.paidAt)}</Line>
          <Line label="Forma de pagamento">{payment.method}</Line>
          <Line label="Nota fiscal">{payment.invoiceNumber}</Line>
        </div>
      )) : <p>Nenhum pagamento registrado para estes atendimentos.</p>}

      <Band>Atendimentos</Band>
      <table>
        <thead><tr><th scope="col">Item</th><th scope="col">Data</th><th scope="col">Horário</th><th scope="col">Descrição</th><th scope="col">Duração</th><th scope="col">Valor</th></tr></thead>
        <tbody>
          {sessions.map((row, index) => (
            <tr key={row.id}>
              <td className="center">{index + 1}</td>
              <td className="center">{sessionDate(row.start_date_time)}</td>
              <td className="center">{formatClinicTime(row.start_date_time, 'pt-BR')}</td>
              <td>{(row.appointment_type_id && services.get(row.appointment_type_id)) || `Atendimento psicológico${row.modality_confirmed ? (row.is_remote ? ' online' : ' presencial') : ''}`}</td>
              <td className="center">{row.duration ? `${row.duration} min` : ''}</td>
              <td className="amount">{money(row.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {/* Outside the table so the totals appear once, at the end, and never on every page. */}
      <dl className="receipt-totals">
        <div><dt>Total dos atendimentos</dt><dd>{money(total)}</dd></div>
        <div><dt>Recebido</dt><dd>{money(received)}</dd></div>
        {balance !== 0 && <div><dt>Saldo em aberto</dt><dd>{money(balance)}</dd></div>}
      </dl>

      {paid && <footer className="receipt-footer">
        <p>Recebemos de <strong>{client.full_name}</strong>{cpf && `, CPF ${cpf}`}, a quantia de <strong>{money(received)}</strong>, referente aos atendimentos psicológicos do período de {period}.</p>
        <div className="receipt-signature">
          <p>Data: ____/____/________</p>
          <p className="signature-line">{issuer.name || issuer.brand}{issuer.registration && <><br />{issuer.registration}</>}</p>
        </div>
      </footer>}
    </article>
  );
}
