'use client';

import { useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { blockSlotAction } from '@/features/appointments/actions';
import { blockedSlotSchema } from '@/lib/validators';

type FormValues = z.input<typeof blockedSlotSchema>;

export function BlockSlotForm({ locale }: { locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(blockedSlotSchema), defaultValues: { timezone: 'America/Sao_Paulo' } });
  const submit = handleSubmit((values) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await blockSlotAction({ ...values, startAt: new Date(values.startAt).toISOString(), endAt: new Date(values.endAt).toISOString() });
        setFeedback({ ok: true, message: pt ? 'Bloqueio adicionado à agenda.' : 'Block added to the schedule.' });
        reset({ timezone: 'America/Sao_Paulo' });
      } catch (cause) {
        setFeedback({ ok: false, message: cause instanceof Error ? cause.message : (pt ? 'Não foi possível salvar o bloqueio.' : 'Could not save the block.') });
      }
    });
  });
  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={pending} className="space-y-4">
        <Field label={pt ? 'Nome' : 'Title'} required error={errors.title?.message}><Input required placeholder={pt ? 'Ex.: Férias' : 'e.g. Time off'} {...register('title')} /></Field>
        <Field label={pt ? 'Motivo (opcional)' : 'Reason (optional)'}><Input {...register('reason')} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={pt ? 'Início' : 'Starts'} required error={errors.startAt?.message}><Input required type="datetime-local" {...register('startAt')} /></Field>
          <Field label={pt ? 'Fim' : 'Ends'} required error={errors.endAt?.message}><Input required type="datetime-local" {...register('endAt')} /></Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={pt ? 'Repetir' : 'Repeat'}>
            <Select defaultValue="" {...register('recurrenceRule')}>
              <option value="">{pt ? 'Não repetir' : 'Does not repeat'}</option>
              <option value="FREQ=DAILY">{pt ? 'Todos os dias' : 'Every day'}</option>
              <option value="FREQ=WEEKLY">{pt ? 'Toda semana' : 'Every week'}</option>
            </Select>
          </Field>
          <Field label={pt ? 'Fuso horário' : 'Time zone'}><Input {...register('timezone')} /></Field>
        </div>
      </fieldset>
      {feedback && <Notice tone={feedback.ok ? 'success' : 'danger'}>{feedback.message}</Notice>}
      <Button className="w-full" type="submit" disabled={pending}>{pending && <LoaderCircle className="animate-spin" />}{pending ? (pt ? 'Salvando…' : 'Saving…') : (pt ? 'Adicionar bloqueio' : 'Add block')}</Button>
    </form>
  );
}
