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
import { userCreateSchema } from '@/lib/validators';
import { createUserAction } from '../actions';

type FormValues = z.input<typeof userCreateSchema>;

export function CreateUserForm({ locale }: { locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(null);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormValues>({ resolver: zodResolver(userCreateSchema), defaultValues: { role: 'client' } });

  const onSubmit = handleSubmit((values) => {
    setFeedback(null);
    startTransition(async () => {
      try {
        await createUserAction(values);
        reset({ email: '', password: '', fullName: '', phone: '', role: 'client' });
        setFeedback({ kind: 'success', message: pt ? 'Conta criada. Envie a senha temporária à pessoa por um canal seguro.' : 'Account created. Share the temporary password through a secure channel.' });
      } catch (cause) {
        setFeedback({ kind: 'error', message: cause instanceof Error ? cause.message : (pt ? 'Não foi possível criar a conta.' : 'Could not create the account.') });
      }
    });
  });

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <fieldset disabled={pending} className="space-y-4">
        <Field label={pt ? 'Nome completo' : 'Full name'} required error={errors.fullName ? (pt ? 'Informe o nome (mínimo 2 letras).' : 'Enter the name (at least 2 letters).') : undefined}>
          <Input autoComplete="off" aria-invalid={Boolean(errors.fullName) || undefined} {...register('fullName')} />
        </Field>
        <Field label={pt ? 'E-mail' : 'Email'} required error={errors.email ? (pt ? 'Informe um e-mail válido.' : 'Enter a valid email.') : undefined}>
          <Input type="email" autoComplete="off" aria-invalid={Boolean(errors.email) || undefined} {...register('email')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={pt ? 'Senha temporária' : 'Temporary password'} required hint={pt ? 'Mínimo de 6 caracteres.' : 'At least 6 characters.'} error={errors.password ? (pt ? 'Use pelo menos 6 caracteres.' : 'Use at least 6 characters.') : undefined}>
            <Input type="password" autoComplete="new-password" aria-invalid={Boolean(errors.password) || undefined} {...register('password')} />
          </Field>
          <Field label={pt ? 'Telefone (opcional)' : 'Phone (optional)'}>
            <Input type="tel" autoComplete="off" {...register('phone')} />
          </Field>
        </div>
        <Field label={pt ? 'Perfil' : 'Role'} hint={pt ? 'Administradores veem toda a clínica.' : 'Administrators can see the whole clinic.'}>
          <Select {...register('role')}>
            <option value="client">{pt ? 'Cliente' : 'Client'}</option>
            <option value="admin">{pt ? 'Administração' : 'Administrator'}</option>
          </Select>
        </Field>
      </fieldset>
      {feedback && <Notice tone={feedback.kind === 'success' ? 'success' : 'danger'}>{feedback.message}</Notice>}
      <Button type="submit" disabled={pending} className="w-full">{pending && <LoaderCircle className="animate-spin" />}{pending ? (pt ? 'Criando…' : 'Creating…') : (pt ? 'Criar conta' : 'Create account')}</Button>
    </form>
  );
}
