'use client';

import { useState, useTransition } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Field, FormActions } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { MoneyInput } from '@/components/ui/money-input';
import { Notice } from '@/components/ui/notice';
import { clinicDate } from '@/lib/clinic-date';
import { saveClientAction } from '../actions';
import { createClientSchema, type ClientFormValues } from '../validation';
import type { Client } from '../types';

const priceOf = (value: number | string | null | undefined) => (value == null ? null : Number(value));

function birthdayOf(date: string | null | undefined) {
  return date ? { month: Number(date.slice(5, 7)), day: Number(date.slice(8, 10)) } : null;
}

export function ClientForm({ client, locale, onSaved, onCancel, onBusyChange }: {
  client: Client | null; locale: 'pt-BR' | 'en-US'; onSaved: () => void; onCancel: () => void; onBusyChange: (busy: boolean) => void;
}) {
  const pt = locale === 'pt-BR';
  const schema = createClientSchema(locale);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');
  const initialBirthday = birthdayOf(client?.birth_date);
  const { control, register, handleSubmit, setValue, formState: { errors } } = useForm<ClientFormValues, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      id: client?.id, fullName: client?.full_name ?? '', email: client?.email ?? '', phone: client?.phone ?? '',
      cpf: client?.cpf ?? '', birthDate: client?.birth_date ?? '', address: client?.address ?? '',
      emergencyContactName: client?.emergency_contact_name ?? '', emergencyContactPhone: client?.emergency_contact_phone ?? '',
      notes: client?.notes ?? '', defaultRemotePrice: priceOf(client?.default_remote_price), defaultOnsitePrice: priceOf(client?.default_onsite_price),
      birthdayMonth: initialBirthday?.month ?? client?.birthday_month ?? null, birthdayDay: initialBirthday?.day ?? client?.birthday_day ?? null,
      invoiceRequired: client?.invoice_required ?? false, billingDay: client?.billing_day ?? null,
      preferredOnsiteWeekdays: client?.preferred_onsite_weekdays ?? [],
    },
  });
  // The database derives the birthday from the birth date, so the form shows the same result.
  const birthDate = useWatch({ control, name: 'birthDate' });
  const birthdayHint = birthDate ? (pt ? 'Preenchido pela data de nascimento.' : 'Filled from the date of birth.') : undefined;
  const submit = handleSubmit((values) => {
    setError('');
    onBusyChange(true);
    startTransition(async () => {
      try {
        const result = await saveClientAction(values);
        if (!result.ok) { setError(result.error); return; }
        onSaved();
      }
      catch (cause) { setError(cause instanceof Error ? cause.message : (pt ? 'Não foi possível salvar.' : 'Could not save.')); }
      finally { onBusyChange(false); }
    });
  });
  const optionalNumber = (value: string | number | null) => value === '' || value == null ? null : Number(value);

  return <form onSubmit={submit} className="space-y-5">
    <fieldset disabled={pending} className="space-y-4">
      <Field label={pt ? 'Nome completo' : 'Full name'} required error={errors.fullName?.message}><Input autoFocus required autoComplete="name" maxLength={160} aria-invalid={Boolean(errors.fullName)} {...register('fullName')} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={pt ? 'Telefone / WhatsApp' : 'Phone / WhatsApp'} error={errors.phone?.message}><Input type="tel" autoComplete="tel" maxLength={40} placeholder="(11) 99999-9999" {...register('phone')} /></Field>
        <Field label={pt ? 'E-mail' : 'Email'} error={errors.email?.message}><Input type="email" autoComplete="email" placeholder="nome@exemplo.com" aria-invalid={Boolean(errors.email)} {...register('email')} /></Field>
        <Field label="CPF" error={errors.cpf?.message}><Input inputMode="numeric" maxLength={14} placeholder="000.000.000-00" aria-invalid={Boolean(errors.cpf)} {...register('cpf')} /></Field>
        <Controller control={control} name="birthDate" render={({ field }) => <DatePicker mode="date" locale={locale} label={pt ? 'Data de nascimento' : 'Date of birth'} error={errors.birthDate?.message} min="1900-01-01" max={clinicDate()} value={field.value ?? ''} onBlur={field.onBlur} onChange={(value) => {
          field.onChange(value);
          const birthday = birthdayOf(value);
          if (!birthday) return;
          setValue('birthdayDay', birthday.day, { shouldDirty: true, shouldValidate: Boolean(errors.birthdayDay) });
          setValue('birthdayMonth', birthday.month, { shouldDirty: true });
        }} />} />
      </div>
      <details className="rounded-lg border border-line bg-raised/60 px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold">{pt ? 'Aniversário, fechamento e presencial' : 'Birthday, billing and on-site preferences'}</summary>
        <p className="mt-3 text-xs text-muted">{pt ? 'Se não souber o ano de nascimento, informe somente o dia e o mês.' : 'If the birth year is unknown, enter only the day and month.'}</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label={pt ? 'Dia do aniversário' : 'Birthday day'} hint={birthdayHint} error={errors.birthdayDay?.message}><Input type="number" min={1} max={31} {...register('birthdayDay', { setValueAs: optionalNumber })} disabled={Boolean(birthDate)} /></Field>
          <Field label={pt ? 'Mês do aniversário' : 'Birthday month'} hint={birthdayHint}><Input type="number" min={1} max={12} {...register('birthdayMonth', { setValueAs: optionalNumber })} disabled={Boolean(birthDate)} /></Field>
          <Field label={pt ? 'Dia de cobrança (1 a 28)' : 'Billing day (1 to 28)'} error={errors.billingDay?.message}><Input type="number" min={1} max={28} {...register('billingDay', { setValueAs: optionalNumber })} /></Field>
          <label className="flex items-center gap-2 self-end pb-2.5 text-sm"><input type="checkbox" className="h-4 w-4" {...register('invoiceRequired')} />{pt ? 'Cliente precisa de nota fiscal' : 'Client needs an invoice'}</label>
        </div>
        <fieldset className="mt-4"><legend className="text-sm font-medium">{pt ? 'Dias preferidos para presencial' : 'Preferred on-site weekdays'}</legend><Controller control={control} name="preferredOnsiteWeekdays" render={({ field }) => <div className="mt-2 flex flex-wrap gap-3">{(pt ? ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']).map((day, index) => <label key={day} className="flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-accent"><input type="checkbox" checked={(field.value ?? []).includes(index)} onChange={(event) => field.onChange(event.target.checked ? [...(field.value ?? []), index] : (field.value ?? []).filter((value) => value !== index))} />{day}</label>)}</div>} /></fieldset>
      </details>
      <Field label={pt ? 'Endereço' : 'Address'} error={errors.address?.message}><Input autoComplete="street-address" placeholder={pt ? 'Rua, número, bairro e cidade' : 'Street, number, district and city'} {...register('address')} /></Field>
      <details className="rounded-lg border border-line bg-raised/60 px-4 py-3" open={Boolean(client)}>
        <summary className="cursor-pointer text-sm font-semibold">{pt ? 'Contato de emergência e valores' : 'Emergency contact and prices'}</summary>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label={pt ? 'Nome do contato de emergência' : 'Emergency contact name'} error={errors.emergencyContactName?.message}><Input {...register('emergencyContactName')} /></Field>
          <Field label={pt ? 'Telefone de emergência' : 'Emergency phone'} error={errors.emergencyContactPhone?.message}><Input type="tel" {...register('emergencyContactPhone')} /></Field>
          <Field label={pt ? 'Valor online' : 'Remote price'} error={errors.defaultRemotePrice?.message}><Controller control={control} name="defaultRemotePrice" render={({ field }) => <MoneyInput placeholder={pt ? 'Usar valor do serviço' : 'Use service price'} value={field.value ?? null} onChange={field.onChange} onBlur={field.onBlur} aria-invalid={Boolean(errors.defaultRemotePrice)} />} /></Field>
          <Field label={pt ? 'Valor presencial' : 'On-site price'} error={errors.defaultOnsitePrice?.message}><Controller control={control} name="defaultOnsitePrice" render={({ field }) => <MoneyInput placeholder={pt ? 'Usar valor do serviço' : 'Use service price'} value={field.value ?? null} onChange={field.onChange} onBlur={field.onBlur} aria-invalid={Boolean(errors.defaultOnsitePrice)} />} /></Field>
        </div>
        <p className="mt-3 text-xs leading-5 text-muted">{pt ? 'Valores definidos aqui são sugeridos ao agendar. Podem ser ajustados em cada atendimento.' : 'These prices are suggested when scheduling and can be adjusted for each appointment.'}</p>
      </details>
      <Field label={pt ? 'Observações do cadastro' : 'Client notes'} error={errors.notes?.message}><Textarea rows={3} maxLength={2000} {...register('notes')} /></Field>
    </fieldset>
    {error && <Notice tone="danger">{error}</Notice>}
    <FormActions>
      <Button type="button" variant="secondary" disabled={pending} onClick={onCancel}>{pt ? 'Cancelar' : 'Cancel'}</Button>
      <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="animate-spin" />}{pending ? (pt ? 'Salvando…' : 'Saving…') : (pt ? 'Salvar cliente' : 'Save client')}</Button>
    </FormActions>
  </form>;
}
