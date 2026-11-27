'use client';

import { useState, useTransition } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { appointmentTypeSchema } from '@/lib/validators';
import { createAppointmentTypeAction } from '../actions';

type FormValues = z.input<typeof appointmentTypeSchema>;
const DEFAULTS: FormValues = { name: '', description: '', defaultDuration: 50, defaultPrice: 0, color: '#1d6a73' };
/** Swatches drawn from the clinic palette; any custom color is still allowed. */
const SWATCHES = [
  { value: '#1d6a73', pt: 'Petróleo', en: 'Petrol' },
  { value: '#5e9e82', pt: 'Verde-mar', en: 'Sea green' },
  { value: '#3f7cac', pt: 'Azul', en: 'Blue' },
  { value: '#8a6bb8', pt: 'Lilás', en: 'Lilac' },
  { value: '#c0843d', pt: 'Âmbar', en: 'Amber' },
  { value: '#b5566a', pt: 'Rosa', en: 'Rose' },
];

export function AppointmentTypeForm({ locale }: { locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const { register, handleSubmit, reset, setValue, control, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(appointmentTypeSchema), defaultValues: DEFAULTS });
  const color = useWatch({ control, name: 'color' });

  const onSubmit = handleSubmit((values) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await createAppointmentTypeAction(values);
        reset(DEFAULTS);
        setFeedback({ ok: true, message: pt ? 'Serviço adicionado.' : 'Service added.' });
      } catch (cause) {
        setFeedback({ ok: false, message: cause instanceof Error ? cause.message : (pt ? 'Não foi possível adicionar o serviço.' : 'Could not add the service.') });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset disabled={isPending} className="space-y-4">
        <Field label={pt ? 'Nome do serviço' : 'Service name'} required error={errors.name?.message}><Input required placeholder={pt ? 'Ex.: Psicoterapia individual' : 'e.g. Individual therapy'} {...register('name')} /></Field>
        <Field label={pt ? 'Descrição (opcional)' : 'Description (optional)'}><Input {...register('description')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={pt ? 'Duração (minutos)' : 'Duration (minutes)'} required error={errors.defaultDuration?.message}><Input type="number" min={15} step={5} required {...register('defaultDuration', { valueAsNumber: true })} /></Field>
          <Field label={pt ? 'Valor padrão (R$)' : 'Default price (BRL)'} required error={errors.defaultPrice?.message}><Input type="number" min={0} step="0.01" required {...register('defaultPrice', { valueAsNumber: true })} /></Field>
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
      </fieldset>
      {feedback && <Notice tone={feedback.ok ? 'success' : 'danger'}>{feedback.message}</Notice>}
      <Button type="submit" disabled={isPending} className="w-full">{isPending && <LoaderCircle className="animate-spin" />}{isPending ? (pt ? 'Salvando…' : 'Saving…') : (pt ? 'Adicionar serviço' : 'Add service')}</Button>
    </form>
  );
}
