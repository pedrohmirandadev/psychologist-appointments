'use client';

import { useState, useTransition } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { MoneyInput } from '@/components/ui/money-input';
import { Notice } from '@/components/ui/notice';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { appointmentRequestSchema } from '@/lib/validators';
import { requestAppointmentAction } from '../actions';
import { onsiteLocation, serviceForFormat, type AppointmentTypeOption } from '../form';

type FormValues = z.input<typeof appointmentRequestSchema>;
const DEFAULTS: FormValues = { appointmentTypeId: '', title: '', preferredStart: '', duration: 60, price: undefined, isRemote: true, location: '', meetingUrl: '', notes: '' };

export function AppointmentRequestForm({ appointmentTypes, locale }: { appointmentTypes: AppointmentTypeOption[]; locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const { register, handleSubmit, reset, setValue, getValues, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(appointmentRequestSchema),
    defaultValues: DEFAULTS,
  });
  const isRemote = useWatch({ control, name: 'isRemote' }) !== false;

  function setFormat(remote: boolean) {
    setValue('isRemote', remote);
    if (remote) return;
    setValue('location', onsiteLocation(getValues('location')));
    // The link field disappears; an invalid link left behind would block sending without explanation.
    setValue('meetingUrl', '');
  }
  function setService(type: AppointmentTypeOption | undefined) {
    setValue('duration', type?.default_duration ?? 60);
    setValue('price', Number(type?.default_price ?? 0), { shouldValidate: Boolean(errors.price) });
  }
  function chooseFormat(remote: boolean) {
    const current = getValues('appointmentTypeId');
    const type = serviceForFormat(appointmentTypes, current, remote);
    setFormat(remote);
    if (type && type.id !== current) { setValue('appointmentTypeId', type.id); setService(type); }
  }

  const submit = handleSubmit((values) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        const result = await requestAppointmentAction({ ...values, preferredStart: new Date(values.preferredStart).toISOString() });
        if (!result.ok) { setFeedback({ kind: 'error', message: result.error }); return; }
        setFeedback({ kind: 'success', message: pt ? 'Pedido enviado. Acompanhe a resposta da clínica nesta página.' : 'Request sent. Follow the clinic’s reply on this page.' });
        reset(DEFAULTS);
      } catch {
        setFeedback({ kind: 'error', message: pt ? 'Não foi possível enviar o pedido. Verifique a conexão e tente novamente.' : 'Could not send the request. Check your connection and try again.' });
      }
    });
  });

  if (!appointmentTypes.length) {
    return <Notice tone="info">{pt ? 'A clínica ainda não cadastrou serviços para pedidos online.' : 'The clinic has not set up services for online requests yet.'}</Notice>;
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={pending} className="space-y-4">
        <Field label={pt ? 'Serviço' : 'Service'} required error={errors.appointmentTypeId && (pt ? 'Escolha um serviço.' : 'Choose a service.')}>
          <Select required {...register('appointmentTypeId', { onChange: (event) => {
            const type = appointmentTypes.find((item) => item.id === event.target.value);
            setService(type);
            if (typeof type?.is_remote === 'boolean') setFormat(type.is_remote);
          } })}>
            <option value="" disabled>{pt ? 'Escolha um serviço' : 'Choose a service'}</option>
            {appointmentTypes.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.default_duration ?? 60} min)</option>)}
          </Select>
        </Field>
        <Field label={pt ? 'Título do pedido (opcional)' : 'Request title (optional)'} error={errors.title && (pt ? 'Use até 160 caracteres.' : 'Use up to 160 characters.')}>
          <Input maxLength={160} placeholder={pt ? 'Ex.: Primeira consulta' : 'e.g. First consultation'} {...register('title')} />
        </Field>
        <Controller control={control} name="preferredStart" render={({ field }) => (
          <DatePicker mode="datetime" locale={locale} required disabled={pending} label={pt ? 'Data e horário desejados' : 'Preferred date and time'} value={field.value} onChange={field.onChange} onBlur={field.onBlur}
            error={errors.preferredStart && (pt ? 'Informe a data e o horário.' : 'Enter the date and time.')} />
        )} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={pt ? 'Duração (minutos)' : 'Duration (minutes)'} required error={errors.duration && (pt ? 'Informe a duração em minutos.' : 'Enter the duration in minutes.')}>
            <Input required type="number" min="15" step="5" {...register('duration', { valueAsNumber: true })} />
          </Field>
          <Controller control={control} name="price" render={({ field }) => (
            <Field label={pt ? 'Valor combinado (R$)' : 'Agreed price (BRL)'} required error={errors.price && (pt ? 'Informe o valor.' : 'Enter the price.')}>
              <MoneyInput required disabled={pending} value={field.value ?? null} onChange={(value) => field.onChange(value ?? undefined)} onBlur={field.onBlur} />
            </Field>
          )} />
        </div>
        <div className="grid content-start gap-1.5">
          <span className="text-sm font-medium text-foreground">{pt ? 'Formato' : 'Format'}</span>
          <Segmented label={pt ? 'Formato' : 'Format'} value={isRemote ? 'remote' : 'onsite'} onChange={(value) => chooseFormat(value === 'remote')} disabled={pending} className="w-full"
            options={[{ value: 'remote', label: pt ? 'Online' : 'Remote' }, { value: 'onsite', label: pt ? 'Presencial' : 'On-site' }]} />
        </div>
        {isRemote
          ? <Field label={pt ? 'Link da reunião (opcional)' : 'Meeting link (optional)'} error={errors.meetingUrl && (pt ? 'Informe um link válido, começando com https://.' : 'Enter a valid link starting with https://.')}><Input type="url" placeholder="https://" {...register('meetingUrl')} /></Field>
          : <Field label={pt ? 'Local' : 'Location'} error={errors.location && (pt ? 'Use até 250 caracteres.' : 'Use up to 250 characters.')}><Input maxLength={250} placeholder={pt ? 'Endereço ou sala' : 'Address or room'} {...register('location')} /></Field>}
        <Field label={pt ? 'Observações para a clínica' : 'Notes for the clinic'} error={errors.notes && (pt ? 'Use até 2.000 caracteres.' : 'Use up to 2,000 characters.')}>
          <Textarea maxLength={2000} placeholder={pt ? 'Algo que ajude a preparar o atendimento' : 'Anything that helps prepare for the session'} {...register('notes')} />
        </Field>
      </fieldset>
      {feedback && <Notice tone={feedback.kind === 'success' ? 'success' : 'danger'}>{feedback.message}</Notice>}
      <Button className="w-full" type="submit" disabled={pending}>
        {pending && <LoaderCircle className="animate-spin" />}
        {pending ? (pt ? 'Enviando…' : 'Sending…') : (pt ? 'Enviar pedido' : 'Send request')}
      </Button>
    </form>
  );
}
