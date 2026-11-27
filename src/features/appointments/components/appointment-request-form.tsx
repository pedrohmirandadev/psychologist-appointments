'use client';

import { useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { appointmentRequestSchema } from '@/lib/validators';
import { requestAppointmentAction } from '../actions';

type FormValues = z.input<typeof appointmentRequestSchema>;
type ServiceOption = { id: string; name: string; default_duration?: number; default_price?: number };

export function AppointmentRequestForm({ appointmentTypes, locale }: { appointmentTypes: ServiceOption[]; locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const { register, handleSubmit, reset, setValue, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(appointmentRequestSchema),
    defaultValues: { isRemote: true, meetingUrl: '', duration: 60, price: 0 },
  });
  const isRemote = useWatch({ control, name: 'isRemote' });

  const submit = handleSubmit((values) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await requestAppointmentAction({ ...values, preferredStart: new Date(values.preferredStart).toISOString() });
        setFeedback({ kind: 'success', message: pt ? 'Pedido enviado. Acompanhe a resposta da clínica nesta página.' : 'Request sent. Follow the clinic’s reply on this page.' });
        reset({ isRemote: true, duration: 60, price: 0 });
      } catch (error) {
        setFeedback({ kind: 'error', message: error instanceof Error ? error.message : (pt ? 'Não foi possível enviar o pedido.' : 'Could not send the request.') });
      }
    });
  });

  if (!appointmentTypes.length) {
    return <Notice tone="info">{pt ? 'A clínica ainda não cadastrou serviços para pedidos online.' : 'The clinic has not set up services for online requests yet.'}</Notice>;
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={pending} className="space-y-4">
        <Field label={pt ? 'Serviço' : 'Service'} required error={errors.appointmentTypeId?.message}>
          <Select required defaultValue="" {...register('appointmentTypeId', { onChange: (event) => { const service = appointmentTypes.find((item) => item.id === event.target.value); setValue('duration', service?.default_duration ?? 60); setValue('price', service?.default_price ?? 0); } })}>
            <option value="" disabled>{pt ? 'Escolha um serviço' : 'Choose a service'}</option>
            {appointmentTypes.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.default_duration ?? 60} min)</option>)}
          </Select>
        </Field>
        <Field label={pt ? 'Título do pedido' : 'Request title'} required error={errors.title?.message}>
          <Input required placeholder={pt ? 'Ex.: Primeira consulta' : 'e.g. First consultation'} {...register('title')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={pt ? 'Data e horário desejados' : 'Preferred date and time'} required error={errors.preferredStart?.message}>
            <Input required type="datetime-local" {...register('preferredStart')} />
          </Field>
          <Field label={pt ? 'Duração (minutos)' : 'Duration (minutes)'} required error={errors.duration?.message}>
            <Input required type="number" min="15" step="5" {...register('duration', { valueAsNumber: true })} />
          </Field>
          <Field label={pt ? 'Formato' : 'Format'}>
            <Select defaultValue="true" {...register('isRemote', { setValueAs: (value) => value === true || value === 'true' })}>
              <option value="true">{pt ? 'Online' : 'Remote'}</option>
              <option value="false">{pt ? 'Presencial' : 'On-site'}</option>
            </Select>
          </Field>
          <Field label={pt ? 'Valor combinado (R$)' : 'Agreed price (BRL)'} required error={errors.price?.message}>
            <Input required type="number" min="0" step="0.01" {...register('price', { valueAsNumber: true })} />
          </Field>
        </div>
        {isRemote === false || String(isRemote) === 'false'
          ? <Field label={pt ? 'Local' : 'Location'}><Input placeholder={pt ? 'Endereço ou sala' : 'Address or room'} {...register('location')} /></Field>
          : <Field label={pt ? 'Link da reunião (opcional)' : 'Meeting link (optional)'} error={errors.meetingUrl?.message}><Input type="url" placeholder="https://" {...register('meetingUrl')} /></Field>}
        <Field label={pt ? 'Observações para a clínica' : 'Notes for the clinic'}>
          <Textarea placeholder={pt ? 'Algo que ajude a preparar o atendimento' : 'Anything that helps prepare for the session'} {...register('notes')} />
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
