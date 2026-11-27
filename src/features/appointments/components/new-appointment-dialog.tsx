'use client';

import { useEffect, useState, useTransition } from 'react';
import type { FormEvent } from 'react';
import { LoaderCircle, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormActions } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { ClientCombobox } from '@/features/clients/components/client-combobox';
import type { ClientOption } from '@/features/clients/types';
import { getOnsiteDaysAction } from '@/features/clinic/actions';
import type { Locale } from '@/lib/i18n';
import { createAppointmentAction } from '../actions';
import { EMPTY_APPOINTMENT_FORM, suggestedPrice, toCreatePayload } from '../form';

export type AppointmentTypeOption = { id: string; name: string; default_duration?: number | null; default_price?: number | string | null };
type OnsiteDay = { id: string; start_time: string; end_time: string; location: string };

export function NewAppointmentDialog({ locale, appointmentTypes, clients, onClose, onCreated }: {
  locale: Locale; appointmentTypes: AppointmentTypeOption[]; clients: ClientOption[]; onClose: () => void; onCreated: () => void;
}) {
  const pt = locale === 'pt-BR';
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [selectedClient, setSelectedClient] = useState<ClientOption | null>(null);
  const [form, setForm] = useState(EMPTY_APPOINTMENT_FORM);
  const [onsite, setOnsite] = useState<{ date: string; failed?: boolean; days: OnsiteDay[] }>({ date: '', days: [] });
  const onsiteDate = form.startDateTime.slice(0, 10);
  const type = appointmentTypes.find((item) => item.id === form.appointmentTypeId);

  useEffect(() => {
    if (form.isRemote || !onsiteDate) return;
    let active = true;
    getOnsiteDaysAction(onsiteDate)
      .then((days) => { if (active) setOnsite({ date: onsiteDate, days }); })
      .catch(() => { if (active) setOnsite({ date: onsiteDate, days: [], failed: true }); });
    return () => { active = false; };
  }, [form.isRemote, onsiteDate]);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function selectType(id: string) {
    const next = appointmentTypes.find((item) => item.id === id);
    setForm((current) => ({ ...current, appointmentTypeId: id, duration: next?.default_duration ?? 60, price: suggestedPrice({ isRemote: current.isRemote, client: selectedClient, type: next }) }));
  }

  function selectMode(isRemote: boolean) {
    setForm((current) => ({ ...current, isRemote, price: suggestedPrice({ isRemote, client: selectedClient, type, fallback: current.price }) }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    startTransition(async () => {
      try {
        await createAppointmentAction(toCreatePayload(form));
        onCreated();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : (pt ? 'Não foi possível salvar o atendimento.' : 'Could not save the appointment.'));
      }
    });
  }

  return (
    <Dialog open busy={pending} onClose={() => { if (!pending) onClose(); }} title={pt ? 'Novo atendimento' : 'New appointment'}
      description={pt ? 'O atendimento entra na agenda como aprovado.' : 'The appointment is added to the schedule as approved.'}
      titleId="new-appointment-title" closeLabel={pt ? 'Fechar' : 'Close'} className="max-w-2xl">
      <form onSubmit={submit} className="space-y-5">
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <ClientCombobox clients={clients} locale={locale} disabled={pending} value={{ id: form.clientId, name: form.clientName }} onChange={(value, client) => {
              setSelectedClient(client);
              setForm((current) => ({ ...current, clientId: value.id, clientName: value.name, price: suggestedPrice({ isRemote: current.isRemote, client, fallback: current.price }) }));
            }} />
          </div>
          <Field label={pt ? 'Título' : 'Title'} required className="sm:col-span-2">
            <Input required value={form.title} onChange={(event) => update('title', event.target.value)} placeholder={pt ? 'Ex.: Sessão individual' : 'e.g. Individual session'} />
          </Field>
          <Field label={pt ? 'Serviço' : 'Service'} className="sm:col-span-2">
            <Select value={form.appointmentTypeId} onChange={(event) => selectType(event.target.value)}>
              <option value="">{pt ? 'Sem serviço específico (60 min)' : 'No specific service (60 min)'}</option>
              {appointmentTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </Select>
          </Field>
          <Field label={pt ? 'Data e hora' : 'Date and time'} required>
            <Input required type="datetime-local" value={form.startDateTime} onChange={(event) => update('startDateTime', event.target.value)} />
          </Field>
          <Field label={pt ? 'Duração (minutos)' : 'Duration (minutes)'} required>
            <Input required type="number" min={15} max={480} step={5} value={form.duration} onChange={(event) => update('duration', Number(event.target.value))} />
          </Field>
          <div className="grid content-start gap-1.5">
            <span className="text-sm font-medium text-foreground">{pt ? 'Formato' : 'Format'}</span>
            <Segmented label={pt ? 'Formato' : 'Format'} value={form.isRemote ? 'remote' : 'onsite'} onChange={(value) => selectMode(value === 'remote')} disabled={pending}
              options={[{ value: 'remote', label: pt ? 'Online' : 'Remote' }, { value: 'onsite', label: pt ? 'Presencial' : 'On-site' }]} className="w-full" />
          </div>
          <Field label={pt ? 'Valor (R$)' : 'Price (BRL)'} required hint={selectedClient ? (pt ? 'Sugerido pelo cadastro do cliente.' : 'Suggested from the client record.') : undefined}>
            <Input required type="number" min={0} step="0.01" value={form.price} onChange={(event) => update('price', Number(event.target.value))} />
          </Field>
          {form.isRemote ? (
            <Field label={pt ? 'Link da reunião' : 'Meeting link'} className="sm:col-span-2">
              <Input type="url" value={form.meetingUrl} onChange={(event) => update('meetingUrl', event.target.value)} placeholder="https://" />
            </Field>
          ) : (
            <Field label={pt ? 'Local' : 'Location'} required className="sm:col-span-2">
              <Input required value={form.location} onChange={(event) => update('location', event.target.value)} placeholder={pt ? 'Endereço ou sala' : 'Address or room'} />
            </Field>
          )}
          {!form.isRemote && onsiteDate && (
            <div role="status" className="rounded-lg border border-line bg-raised p-3 text-sm sm:col-span-2">
              {onsite.date !== onsiteDate ? (
                <span className="flex items-center gap-2 text-muted"><LoaderCircle className="h-4 w-4 animate-spin" />{pt ? 'Consultando os dias presenciais…' : 'Checking on-site days…'}</span>
              ) : onsite.failed ? (
                <span className="text-muted">{pt ? 'Não foi possível consultar os dias presenciais. Informe o local manualmente.' : 'Could not load on-site days. Enter the location manually.'}</span>
              ) : onsite.days.length ? (
                <>
                  <p className="font-medium">{pt ? 'Presencial nesta data' : 'On-site hours on this date'}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {onsite.days.map((day) => (
                      <button type="button" key={day.id} onClick={() => update('location', day.location)} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm text-accent hover:border-primary">
                        <MapPin className="h-3.5 w-3.5" />{day.start_time.slice(0, 5)}–{day.end_time.slice(0, 5)}, {day.location}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <span className="text-muted">{pt ? 'Nenhum horário presencial nesta data. Informe o local ou configure em Disponibilidade.' : 'No on-site hours on this date. Enter a location or set them up in Availability.'}</span>
              )}
            </div>
          )}
          <Field label={pt ? 'Observações' : 'Notes'} className="sm:col-span-2">
            <Textarea rows={2} value={form.notes} onChange={(event) => update('notes', event.target.value)} />
          </Field>
        </fieldset>
        {error && <Notice tone="danger">{error}</Notice>}
        <FormActions>
          <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>{pt ? 'Cancelar' : 'Cancel'}</Button>
          <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="animate-spin" />}{pending ? (pt ? 'Salvando…' : 'Saving…') : (pt ? 'Criar atendimento' : 'Create appointment')}</Button>
        </FormActions>
      </form>
    </Dialog>
  );
}
