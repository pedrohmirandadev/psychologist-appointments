'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Field, FormActions } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { StatusBadge } from '@/components/ui/status-badge';
import { FileSpreadsheet } from 'lucide-react';
import { ClientCombobox } from '@/features/clients/components/client-combobox';
import type { ClientOption } from '@/features/clients/types';
import { preserveImportNoteAction, reviewAgendaEntryAction } from '../actions';

export type ImportEntry = { id: string; source_cell: string; original_text: string; proposed_name: string | null; proposed_start: string | null; reason: string | null; state: string; appointment_id: string | null };
export type ImportedAppointment = { id: string; client_id: string; title: string; start_date_time: string; duration: number; price: number; status: string; is_remote: boolean; modality_confirmed: boolean; price_confirmed: boolean; location: string | null };

export function ImportReview({ entries, appointments, clients, locale }: { entries: ImportEntry[]; appointments: ImportedAppointment[]; clients: ClientOption[]; locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const [selected, setSelected] = useState<ImportEntry | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const router = useRouter();
  return <>
    {entries.length ? <Card className="overflow-hidden"><ul className="divide-y divide-line">{entries.map((entry) => {
      const a = appointments.find((row) => row.id === entry.appointment_id);
      return <li key={entry.id} className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{pt ? 'Célula' : 'Cell'} AGENDA!{entry.source_cell}</p>
          <p className="mt-1 whitespace-pre-wrap break-words font-semibold">{entry.original_text}</p>
          <p className="mt-1 text-sm text-muted">{entry.reason ? (pt ? entry.reason : 'Review required. Original source note: ' + entry.reason) : a?.price_confirmed && a.modality_confirmed ? (pt ? 'Dados revisados.' : 'Details reviewed.') : (pt ? 'Importado. Confirme valor, formato e situação.' : 'Imported. Confirm price, format and status.')}</p>
          {a && <p className="mt-2 flex flex-wrap items-center gap-2 text-sm"><StatusBadge status={a.status} locale={locale} /><span className="tabular-nums">{a.price_confirmed ? new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' }).format(Number(a.price)) : <span className="text-muted">{pt ? 'Valor a confirmar' : 'Price to confirm'}</span>}</span></p>}
        </div>
        {entry.state !== 'note' && <div className="flex shrink-0 gap-2">
          {entry.state === 'review' && <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => startTransition(async () => { try { await preserveImportNoteAction(entry.id); router.refresh(); } catch { setError(pt ? 'Não foi possível salvar.' : 'Could not save.'); } })}>{pt ? 'Manter como anotação' : 'Keep as note'}</Button>}
          <Button type="button" variant="secondary" size="sm" onClick={() => { setSelected(entry); setError(''); }}>{pt ? 'Revisar' : 'Review'}</Button>
        </div>}
      </li>;
    })}</ul></Card> : <EmptyState icon={FileSpreadsheet} title={pt ? 'Nenhum registro neste filtro' : 'No entries in this filter'} />}
    {error && !selected && <Notice tone="danger" className="mt-3">{error}</Notice>}
    {selected && <Dialog open busy={pending} title={pt ? 'Revisar atendimento importado' : 'Review imported session'} titleId="review-agenda" closeLabel={pt ? 'Fechar' : 'Close'} onClose={() => setSelected(null)}>
      <ReviewForm key={selected.id} entry={selected} appointment={appointments.find((row) => row.id === selected.appointment_id)} clients={clients} locale={locale} pending={pending} error={error} onSubmit={(appointment) => startTransition(async () => { setError(''); try { await reviewAgendaEntryAction({ entryId: selected.id, appointment }); setSelected(null); router.refresh(); } catch (cause) { setError(cause instanceof Error ? cause.message : (pt ? 'Não foi possível salvar.' : 'Could not save.')); } })} />
    </Dialog>}
  </>;
}

function ReviewForm({ entry, appointment, clients, locale, pending, error, onSubmit }: { entry: ImportEntry; appointment?: ImportedAppointment; clients: ClientOption[]; locale: 'pt-BR' | 'en-US'; pending: boolean; error: string; onSubmit: (data: unknown) => void }) {
  const pt = locale === 'pt-BR';
  const existing = clients.find((client) => client.id === appointment?.client_id);
  const [client, setClient] = useState({ id: existing?.id ?? '', name: existing?.full_name ?? entry.proposed_name ?? '' });
  const [mode, setMode] = useState(appointment?.modality_confirmed ? (appointment.is_remote ? 'remote' : 'onsite') : '');
  const start = appointment?.start_date_time ?? entry.proposed_start;
  const localStart = start ? new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(start)).replace(' ', 'T') : '';
  return <form className="mt-5 space-y-4" onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const startDate = new Date(`${form.get('start')}-03:00`);
    const duration = Number(form.get('duration'));
    onSubmit({ clientId: client.id || undefined, clientName: client.name || undefined, title: String(form.get('title')), startDateTime: startDate.toISOString(), endDateTime: new Date(startDate.getTime() + duration * 60000).toISOString(), duration, price: Number(form.get('price')), status: String(form.get('status')), isRemote: mode === 'remote', location: String(form.get('location') ?? ''), notes: String(form.get('notes') ?? '') });
  }}><p className="rounded-lg border border-line bg-raised px-3 py-2.5 text-sm"><span className="block text-xs font-medium text-muted">{pt ? 'Texto original' : 'Original text'}</span>{entry.original_text}</p><fieldset disabled={pending} className="space-y-4">
    {appointment ? <p className="text-sm"><span className="text-muted">{pt ? 'Cliente: ' : 'Client: '}</span><span className="font-semibold">{existing?.full_name ?? entry.proposed_name}</span></p> : <ClientCombobox locale={locale} clients={clients} value={client} disabled={pending} onChange={setClient} />}
    <Field label={pt ? 'Título' : 'Title'}><Input name="title" required maxLength={160} defaultValue={appointment?.title ?? `Sessão · ${entry.proposed_name ?? ''}`} /></Field>
    <div className="grid gap-3 sm:grid-cols-2"><Field label={pt ? 'Data e hora (São Paulo)' : 'Date and time (São Paulo)'}><Input name="start" type="datetime-local" required defaultValue={localStart} /></Field><Field label={pt ? 'Duração (minutos)' : 'Duration (minutes)'}><Input name="duration" type="number" min={15} max={480} required defaultValue={appointment?.duration ?? 60} /></Field><Field label={pt ? 'Valor acordado (R$)' : 'Agreed price (BRL)'}><Input name="price" type="number" min={0} step="0.01" required defaultValue={appointment?.price_confirmed ? appointment.price : undefined} /></Field><Field label={pt ? 'Situação' : 'Status'}><Select name="status" defaultValue={appointment?.status ?? 'pending'}>{[['pending', pt ? 'Pendente' : 'Pending'], ['approved', pt ? 'Aprovado' : 'Approved'], ['completed', pt ? 'Concluído' : 'Completed'], ['cancelled', pt ? 'Cancelado' : 'Cancelled'], ['rejected', pt ? 'Recusado' : 'Rejected']].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></Field></div>
    <Field label={pt ? 'Modalidade' : 'Format'}><Select required value={mode} onChange={(event) => setMode(event.target.value)}><option value="">{pt ? 'Confirmar modalidade' : 'Confirm format'}</option><option value="remote">{pt ? 'Remoto' : 'Remote'}</option><option value="onsite">{pt ? 'Presencial' : 'On-site'}</option></Select></Field>
    {mode === 'onsite' && <Field label={pt ? 'Local' : 'Location'}><Input name="location" required defaultValue={appointment?.location ?? ''} /></Field>}
    <Field label={pt ? 'Observações' : 'Notes'}><Input name="notes" maxLength={1800} /></Field>
  </fieldset>{error && <Notice tone="danger">{error}</Notice>}<FormActions><Button type="submit" disabled={pending}>{pending ? (pt ? 'Salvando…' : 'Saving…') : (pt ? 'Confirmar dados' : 'Confirm details')}</Button></FormActions></form>;
}

