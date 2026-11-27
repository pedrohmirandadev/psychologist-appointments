'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

/** Maps Supabase/network failures to a message the person can act on. */
export function loginErrorMessage(message: string, pt: boolean) {
  return /fetch|network|resolve|enotfound/i.test(message)
    ? (pt ? 'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.' : 'Could not reach the server. Check your connection and try again.')
    : (pt ? 'E-mail ou senha incorretos. Confira os dados e tente novamente.' : 'Incorrect email or password. Check your details and try again.');
}

export function LoginForm({ locale }: { locale: 'pt-BR' | 'en-US' }) {
  const router = useRouter();
  const pt = locale === 'pt-BR';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw authError;
      router.replace('/dashboard');
      router.refresh();
    } catch (cause) {
      setError(loginErrorMessage(cause instanceof Error ? cause.message : '', pt));
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label={pt ? 'E-mail' : 'Email'}>
        <Input type="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" inputMode="email" required placeholder={pt ? 'nome@exemplo.com' : 'name@example.com'} aria-invalid={Boolean(error) || undefined} />
      </Field>
      <Field label={pt ? 'Senha' : 'Password'}>
        <span className="relative block">
          <Input type={showPassword ? 'text' : 'password'} name="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required className="pr-11" aria-invalid={Boolean(error) || undefined} />
          <button type="button" onClick={() => setShowPassword((value) => !value)} aria-pressed={showPassword} aria-label={showPassword ? (pt ? 'Ocultar senha' : 'Hide password') : (pt ? 'Mostrar senha' : 'Show password')} className="absolute inset-y-0 right-1 my-auto grid h-8 w-9 place-items-center rounded-md text-muted hover:text-foreground">
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </span>
      </Field>
      {error && <Notice tone="danger">{error}</Notice>}
      <Button className="w-full" size="lg" type="submit" disabled={loading}>
        {loading && <LoaderCircle className="animate-spin" />}
        {loading ? (pt ? 'Entrando…' : 'Signing in…') : (pt ? 'Entrar' : 'Sign in')}
      </Button>
    </form>
  );
}
