'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { LoaderCircle, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { createAvailabilityRuleAction } from '@/features/appointments/actions';
import { availabilityRuleSchema } from '@/lib/validators';

type Values = z.input<typeof availabilityRuleSchema>;

export function AvailabilityRuleForm({ locale }: { locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(availabilityRuleSchema),
    defaultValues: { weekday: 1, startTime: '09:00', endTime: '18:00', timezone: 'America/Sao_Paulo' },
  });

  const submit = handleSubmit((values) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await createAvailabilityRuleAction(values);
        reset(values);
        setFeedback({ ok: true, message: pt ? 'Turno adicionado.' : 'Shift added.' });
      } catch (cause) {
        setFeedback({ ok: false, message: cause instanceof Error ? cause.message : (pt ? 'Não foi possível adicionar o turno.' : 'Could not add the shift.') });
      }
    });
  });

  const days = pt
    ? ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']
    : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Field label={pt ? 'Dia da semana' : 'Weekday'}>
          <Select {...register('weekday', { valueAsNumber: true })}>{days.map((day, index) => <option key={day} value={index}>{day}</option>)}</Select>
        </Field>
        <Field label={pt ? 'Início' : 'Start'} error={errors.startTime ? (pt ? 'Informe um horário válido.' : 'Enter a valid time.') : undefined}><Input type="time" {...register('startTime')} /></Field>
        <Field label={pt ? 'Fim' : 'End'} error={errors.endTime ? (pt ? 'O fim deve ser depois do início.' : 'End must be after start.') : undefined}><Input type="time" {...register('endTime')} /></Field>
      </fieldset>
      <input type="hidden" {...register('timezone')} />
      {feedback && <Notice tone={feedback.ok ? 'success' : 'danger'}>{feedback.message}</Notice>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{pt ? 'Fuso horário: São Paulo (America/Sao_Paulo)' : 'Time zone: São Paulo (America/Sao_Paulo)'}</p>
        <Button type="submit" variant="secondary" disabled={pending}>{pending ? <LoaderCircle className="animate-spin" /> : <Plus />}{pending ? (pt ? 'Salvando…' : 'Saving…') : (pt ? 'Adicionar turno' : 'Add shift')}</Button>
      </div>
    </form>
  );
}
