'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import type { FormEvent } from 'react';
import { LoaderCircle, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog } from '@/components/ui/dialog';
import { Field, FormActions } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { MoneyInput } from '@/components/ui/money-input';
import { Notice } from '@/components/ui/notice';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { ClientCombobox } from '@/features/clients/components/client-combobox';
import type { ClientOption } from '@/features/clients/types';
import { getOnsiteDaysAction } from '@/features/clinic/actions';
import type { ActionResult } from '@/lib/action-result';
import type { Locale } from '@/lib/i18n';
import { createAppointmentAction, updateAppointmentAction } from '../actions';
import {
  applyClient, applyFormat, applyService, appointmentFormError, editAppointmentForm, hasChanges, newAppointmentForm, suggestedPrice, toCreatePayload, toUpdatePatch,
  type AppointmentForm, type AppointmentTypeOption, type EditableAppointment,
} from '../form';

type OnsiteDay = { id: string; start_time: string; end_time: string; location: string };

/** One form for both cases: with `appointment` it edits that record, without it creates a new one. */
export function AppointmentFormDialog({ locale, appointmentTypes, clients: loadedClients, appointment, start = '', onClose, onSaved }: {
  locale: Locale; appointmentTypes: AppointmentTypeOption[]; clients: ClientOption[] | null;
  appointment?: EditableAppointment & { type: string };
  /** Day ("yyyy-MM-dd") or day and time ("yyyy-MM-ddTHH:mm") of a new appointment. */
  start?: string; onClose: () => void; onSaved: () => void;
}) {
  const pt = locale === 'pt-BR';
  const clients = loadedClients ?? [];
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [form, setForm] = useState<AppointmentForm>(() => appointment
    ? editAppointmentForm(appointment, appointmentTypes, clients.find((client) => client.id === appointment.clientId))
    : newAppointmentForm(appointmentTypes, start));
  const [onsite, setOnsite] = useState<{ date: string; failed?: boolean; days: OnsiteDay[] }>({ date: '', days: [] });
  const errorRef = useRef<HTMLDivElement>(null);
  const selectedClient = clients.find((client) => client.id === form.clientId) ?? null;
  const storedTypeId = appointment?.appointmentTypeId;
  // A service that was deactivated still belongs to the appointments that use it.
  const inactiveType = appointment && storedTypeId && !appointmentTypes.some((item) => item.id === storedTypeId) ? { id: storedTypeId, name: appointment.type } : null;
  const showLocation = form.modalityConfirmed && !form.isRemote;
  const onsiteDate = form.startDateTime.slice(0, 10);

  useEffect(() => {
    if (!showLocation || !onsiteDate) return;
    let active = true;
    getOnsiteDaysAction(onsiteDate)
      .then((days) => { if (active) setOnsite({ date: onsiteDate, days }); })
      .catch(() => { if (active) setOnsite({ date: onsiteDate, days: [], failed: true }); });
    return () => { active = false; };
  }, [showLocation, onsiteDate]);

  useEffect(() => { if (error) errorRef.current?.scrollIntoView?.({ block: 'nearest' }); }, [error]);

  function update<K extends keyof AppointmentForm>(key: K, value: AppointmentForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = appointmentFormError(form, locale, appointment);
    setError(problem);
    if (problem) return;
    const patch = appointment ? toUpdatePatch(appointment, form) : null;
    if (patch && !hasChanges(patch)) { onClose(); return; }
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = patch ? await updateAppointmentAction(patch) : await createAppointmentAction(toCreatePayload(form));
      } catch {
        result = { ok: false, error: pt ? 'Não foi possível salvar o atendimento. Verifique a conexão e tente novamente.' : 'Could not save the appointment. Check your connection and try again.' };
      }
      if (result.ok) onSaved();
      else setError(result.error);
    });
  }

  const suggestion = suggestedPrice({ isRemote: form.isRemote, client: selectedClient });
  const priceHint = form.price === null && appointment && !appointment.priceConfirmed
    ? (pt ? 'Valor a confirmar. Deixe vazio para manter assim.' : 'Price to confirm. Leave empty to keep it that way.')
    : form.priceEdited || form.price === null ? undefined
      : suggestion !== null ? (pt ? 'Sugerido pelo cadastro do cliente.' : 'Suggested from the client record.')
        : form.appointmentTypeId ? (pt ? 'Sugerido pelo serviço.' : 'Suggested from the service.') : undefined;
  const priceRequired = !appointment || appointment.priceConfirmed;
  const formatValue: 'remote' | 'onsite' | 'unconfirmed' = !form.modalityConfirmed ? 'unconfirmed' : form.isRemote ? 'remote' : 'onsite';

  return (
    <Dialog open busy={pending} onClose={() => { if (!pending) onClose(); }}
      title={appointment ? (pt ? 'Editar atendimento' : 'Edit appointment') : (pt ? 'Novo atendimento' : 'New appointment')}
      description={appointment ? undefined : (pt ? 'O atendimento entra na agenda como aprovado.' : 'The appointment is added to the schedule as approved.')}
      titleId="appointment-form-title" closeLabel={pt ? 'Fechar' : 'Close'} className="max-w-2xl">
      <form onSubmit={submit} className="space-y-5">
        {!loadedClients && <Notice tone="warning">{pt ? 'Não foi possível carregar os clientes. Atualize a página antes de salvar para não duplicar cadastros.' : 'Could not load clients. Refresh the page before saving to avoid duplicate records.'}</Notice>}
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <ClientCombobox clients={clients} locale={locale} disabled={pending} allowCreate={!appointment} value={{ id: form.clientId, name: form.clientName }}
              onChange={(value, client) => setForm((current) => applyClient(current, value, client, appointmentTypes, appointment))} />
          </div>
          <Field label={pt ? 'Título (opcional)' : 'Title (optional)'} hint={pt ? 'Sem título, a agenda mostra “cliente - serviço”.' : 'Without a title, the calendar shows “client - service”.'} className="sm:col-span-2">
            <Input maxLength={160} value={form.title} onChange={(event) => update('title', event.target.value)} placeholder={pt ? 'Ex.: Sessão individual' : 'e.g. Individual session'} />
          </Field>
          <Field label={pt ? 'Serviço' : 'Service'} className="sm:col-span-2">
            <Select value={form.appointmentTypeId} onChange={(event) => {
              const id = event.target.value;
              // Going back to a deactivated service only restores the link; its price and format are unknown here.
              setForm((current) => (id && id === inactiveType?.id ? { ...current, appointmentTypeId: id } : applyService(current, id, appointmentTypes, selectedClient)));
            }}>
              <option value="">{pt ? 'Sem serviço específico (60 min)' : 'No specific service (60 min)'}</option>
              {appointmentTypes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              {inactiveType && <option value={inactiveType.id}>{inactiveType.name} {pt ? '(inativo)' : '(inactive)'}</option>}
            </Select>
          </Field>
          <DatePicker mode="datetime" locale={locale} required disabled={pending} label={pt ? 'Data e hora' : 'Date and time'} defaultDay={appointment ? undefined : start.slice(0, 10)}
            hint={!appointment && start.length === 10 && !form.startDateTime ? (pt ? 'Falta escolher o horário.' : 'Choose the time.') : undefined} value={form.startDateTime} onChange={(value) => update('startDateTime', value)} />
          <Field label={pt ? 'Duração (minutos)' : 'Duration (minutes)'} required>
            <Input required type="number" min={15} max={480} value={form.duration || ''} onChange={(event) => update('duration', Number(event.target.value))} />
          </Field>
          <div className="grid content-start gap-1.5">
            <span className="text-sm font-medium text-foreground">{pt ? 'Formato' : 'Format'}</span>
            <Segmented label={pt ? 'Formato' : 'Format'} value={formatValue} onChange={(value) => setForm((current) => applyFormat(current, value === 'remote', appointmentTypes, selectedClient))} disabled={pending}
              options={[{ value: 'remote', label: pt ? 'Online' : 'Remote' }, { value: 'onsite', label: pt ? 'Presencial' : 'On-site' }]} className="w-full" />
            {!form.modalityConfirmed && <span className="text-xs text-muted">{pt ? 'Formato a confirmar. Escolha um para confirmar.' : 'Format to confirm. Choose one to confirm it.'}</span>}
          </div>
          <Field label={pt ? 'Valor (R$)' : 'Price (BRL)'} required={priceRequired} hint={priceHint}>
            <MoneyInput required={priceRequired} disabled={pending} value={form.price} onChange={(price) => setForm((current) => (price === current.price ? current : { ...current, price, priceEdited: true }))} />
          </Field>
          {form.modalityConfirmed && (form.isRemote ? (
            <Field label={pt ? 'Link da reunião (opcional)' : 'Meeting link (optional)'} className="sm:col-span-2">
              <Input type="url" value={form.meetingUrl} onChange={(event) => update('meetingUrl', event.target.value)} placeholder="https://" />
            </Field>
          ) : (
            <Field label={pt ? 'Local' : 'Location'} required className="sm:col-span-2">
              <Input required maxLength={250} value={form.location} onChange={(event) => update('location', event.target.value)} placeholder={pt ? 'Endereço ou sala' : 'Address or room'} />
            </Field>
          ))}
          {showLocation && onsiteDate && (
            <div role="status" className="rounded-lg border border-line bg-raised p-3 text-sm sm:col-span-2">
              {onsite.date !== onsiteDate ? (
                <span className="flex items-center gap-2 text-muted"><LoaderCircle className="h-4 w-4 animate-spin" />{pt ? 'Consultando os dias presenciais…' : 'Checking on-site days…'}</span>
              ) : onsite.failed ? (
                <span className="text-muted">{pt ? 'Não foi possível consultar os dias presenciais. Confira o local acima.' : 'Could not load on-site days. Check the location above.'}</span>
              ) : onsite.days.length ? (
                <>
                  <p className="font-medium">{pt ? 'Presencial nesta data' : 'On-site hours on this date'}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {onsite.days.map((day) => (
                      <button type="button" key={day.id} onClick={() => update('location', day.location)} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-left text-sm text-accent hover:border-primary">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />{day.start_time.slice(0, 5)}–{day.end_time.slice(0, 5)}, {day.location}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <span className="text-muted">{pt ? 'Nenhum horário presencial configurado nesta data em Disponibilidade.' : 'No on-site hours set for this date in Availability.'}</span>
              )}
            </div>
          )}
          <Field label={pt ? 'Observações' : 'Notes'} className="sm:col-span-2">
            <Textarea rows={appointment?.notes ? 4 : 2} maxLength={2000} value={form.notes} onChange={(event) => update('notes', event.target.value)} />
          </Field>
        </fieldset>
        {error && <div ref={errorRef} className="scroll-mb-6"><Notice tone="danger" title={pt ? 'O atendimento não foi salvo' : 'The appointment was not saved'}>{error}</Notice></div>}
        <FormActions>
          <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>{appointment ? (pt ? 'Descartar' : 'Discard') : (pt ? 'Cancelar' : 'Cancel')}</Button>
          <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="animate-spin" />}{pending ? (pt ? 'Salvando…' : 'Saving…')
            : appointment ? (pt ? 'Salvar alterações' : 'Save changes') : (pt ? 'Criar atendimento' : 'Create appointment')}</Button>
        </FormActions>
      </form>
    </Dialog>
  );
}
