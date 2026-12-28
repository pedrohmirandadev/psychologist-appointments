'use client';

import { useState, useTransition } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { MoneyInput } from '@/components/ui/money-input';
import { Notice } from '@/components/ui/notice';
import { Segmented } from '@/components/ui/segmented';
import { createServiceAction, updateServiceAction } from '../type-actions';
import { appointmentTypeFormSchema, NEW_APPOINTMENT_TYPE, toAppointmentTypeInput, type AppointmentTypeInput, type AppointmentTypeRow, type AppointmentTypeValues } from '../type-schema';

/** Swatches drawn from the clinic palette; any custom color is still allowed. */
const SWATCHES = [
  { value: '#1d6a73', pt: 'Petróleo', en: 'Petrol' },
  { value: '#5e9e82', pt: 'Verde-mar', en: 'Sea green' },
  { value: '#3f7cac', pt: 'Azul', en: 'Blue' },
  { value: '#8a6bb8', pt: 'Lilás', en: 'Lilac' },
  { value: '#c0843d', pt: 'Âmbar', en: 'Amber' },
  { value: '#b5566a', pt: 'Rosa', en: 'Rose' },
];

/** Creates a service, or edits `service` when given. */
export function AppointmentTypeForm({ locale, service, onSaved, onCancel, onPendingChange }: {
  locale: 'pt-BR' | 'en-US'; service?: AppointmentTypeRow; onSaved?: () => void; onCancel?: () => void; onPendingChange?: (pending: boolean) => void;
}) {
  const pt = locale === 'pt-BR';
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const { register, handleSubmit, reset, setValue, control, formState: { errors } } = useForm<AppointmentTypeInput, unknown, AppointmentTypeValues>({
    resolver: zodResolver(appointmentTypeFormSchema(pt)),
    defaultValues: service ? toAppointmentTypeInput(service) : NEW_APPOINTMENT_TYPE,
  });
  const color = useWatch({ control, name: 'color' });

  const onSubmit = handleSubmit((values) => {
    setFeedback(null);
    onPendingChange?.(true);
    startTransition(async () => {
      try {
        const result = service ? await updateServiceAction(service.id, values) : await createServiceAction(values);
        if (!result.ok) { setFeedback({ ok: false, message: result.error }); return; }
        if (!service) {
          reset(NEW_APPOINTMENT_TYPE);
          setFeedback({ ok: true, message: pt ? 'Serviço adicionado.' : 'Service added.' });
        }
        onSaved?.();
      } catch {
        setFeedback({ ok: false, message: pt ? 'Não foi possível salvar o serviço. Verifique a conexão e tente novamente.' : 'Could not save the service. Check your connection and try again.' });
      } finally {
        onPendingChange?.(false);
      }
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <fieldset disabled={isPending} className="space-y-4">
        <Field label={pt ? 'Nome do serviço' : 'Service name'} required error={errors.name?.message}><Input aria-invalid={Boolean(errors.name)} maxLength={120} placeholder={pt ? 'Ex.: Psicoterapia individual' : 'e.g. Individual therapy'} {...register('name')} /></Field>
        <Field label={pt ? 'Descrição (opcional)' : 'Description (optional)'} error={errors.description?.message}><Input aria-invalid={Boolean(errors.description)} maxLength={500} {...register('description')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={pt ? 'Duração (minutos)' : 'Duration (minutes)'} required error={errors.defaultDuration?.message}><Input type="number" min={15} max={480} step={5} aria-invalid={Boolean(errors.defaultDuration)} {...register('defaultDuration', { valueAsNumber: true })} /></Field>
          <Field label={pt ? 'Valor padrão (R$)' : 'Default price (BRL)'} required error={errors.defaultPrice?.message}>
            <Controller control={control} name="defaultPrice" render={({ field }) => (
              <MoneyInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} disabled={isPending} aria-invalid={Boolean(errors.defaultPrice)} />
            )} />
          </Field>
        </div>
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">{pt ? 'Formato' : 'Format'}</span>
          <Controller control={control} name="isRemote" render={({ field }) => (
            <Segmented
              label={pt ? 'Formato' : 'Format'} className="w-full" disabled={isPending}
              value={field.value === null ? 'both' : field.value ? 'online' : 'onsite'}
              onChange={(value) => field.onChange(value === 'both' ? null : value === 'online')}
              options={[
                { value: 'online', label: 'Online' },
                { value: 'onsite', label: pt ? 'Presencial' : 'On-site' },
                { value: 'both', label: pt ? 'Ambos' : 'Either' },
              ]}
            />
          )} />
        </div>
        <fieldset>
          <legend className="text-sm font-medium">{pt ? 'Cor no calendário' : 'Calendar color'}</legend>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {SWATCHES.map((swatch) => (
              <button key={swatch.value} type="button" onClick={() => setValue('color', swatch.value, { shouldDirty: true })} aria-label={pt ? swatch.pt : swatch.en} title={pt ? swatch.pt : swatch.en} aria-pressed={color?.toLowerCase() === swatch.value}
                className="h-8 w-8 rounded-full border-2 border-surface ring-1 ring-line transition-shadow aria-pressed:ring-2 aria-pressed:ring-foreground" style={{ backgroundColor: swatch.value }} />
            ))}
            <label className="ml-1 inline-flex items-center gap-2 text-sm text-muted">
              <input type="color" {...register('color')} className="h-8 w-10 cursor-pointer rounded-md border border-line bg-surface p-0.5" />
              {pt ? 'Outra' : 'Custom'}
            </label>
          </div>
        </fieldset>
        {/* Inactive services are not offered when scheduling, so they cannot be the default. */}
        {(!service || service.is_active) && <label className="flex items-start gap-3 rounded-lg border border-line px-3 py-2.5">
          <input type="checkbox" {...register('isDefault')} className="mt-0.5 h-4 w-4 shrink-0 accent-[hsl(var(--primary))]" />
          <span>
            <span className="block text-sm font-medium">{pt ? 'Serviço padrão' : 'Default service'}</span>
            <span className="block text-xs text-muted">{pt ? 'Novos atendimentos já começam com este serviço, inclusive o valor.' : 'New appointments start with this service, including its price.'}</span>
          </span>
        </label>}
      </fieldset>
      {feedback && <Notice tone={feedback.ok ? 'success' : 'danger'}>{feedback.message}</Notice>}
      <div className="flex gap-2">
        {onCancel && <Button type="button" variant="secondary" disabled={isPending} onClick={onCancel}>{pt ? 'Cancelar' : 'Cancel'}</Button>}
        <Button type="submit" disabled={isPending} className="flex-1">{isPending && <LoaderCircle className="animate-spin" />}{isPending ? (pt ? 'Salvando…' : 'Saving…') : service ? (pt ? 'Salvar alterações' : 'Save changes') : (pt ? 'Adicionar serviço' : 'Add service')}</Button>
      </div>
    </form>
  );
}
