import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BrandLockup } from '@/components/brand-logo';
import { SystemicRing } from '@/components/brand/systemic-ring';
import { LanguageToggle } from '@/components/theme/language-toggle';
import { ThemeToggle } from '@/components/theme/theme-toggle';
import { LoginForm } from '@/features/auth/components/login-form';
import { getRequestLocale } from '@/lib/request-locale';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage() {
  const locale = await getRequestLocale();
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect('/dashboard');
  const pt = locale === 'pt-BR';
  return (
    <main id="main-content" className="grid min-h-[100svh] lg:grid-cols-[minmax(0,1.1fr)_minmax(440px,0.9fr)]">
      <section aria-hidden="true" className="relative hidden overflow-hidden bg-brand-panel text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <p className="font-display text-sm font-medium tracking-tight text-white/80">Visão Sistêmica</p>
        <div className="mx-auto w-full max-w-[460px]">
          <SystemicRing className="w-full" />
        </div>
        <div className="max-w-md">
          <p className="font-display text-[1.65rem] font-normal leading-snug tracking-tight text-white">
            {pt ? 'Cada pessoa, cada sessão e cada vínculo, organizados com cuidado.' : 'Every person, session and connection, organized with care.'}
          </p>
          <p className="mt-3 text-sm text-white/65">{pt ? 'Agenda, clientes e fechamentos da clínica em um só lugar.' : 'The clinic’s schedule, clients and billing in one place.'}</p>
        </div>
      </section>

      <section className="flex flex-col bg-surface px-6 py-8 sm:px-12">
        <div className="flex justify-end gap-1">
          <LanguageToggle locale={locale} />
          <ThemeToggle locale={locale} />
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <span className="inline-flex self-start rounded-xl dark:bg-white/92 dark:p-2">
            <BrandLockup height={96} />
          </span>
          <h1 className="mt-10 font-display text-2xl font-medium text-foreground">{pt ? 'Entrar na sua conta' : 'Sign in to your account'}</h1>
          <p className="mt-1.5 text-sm text-muted">{pt ? 'Use o e-mail e a senha cadastrados pela clínica.' : 'Use the email and password set up by the clinic.'}</p>
          <div className="mt-8">
            <LoginForm locale={locale} />
          </div>
        </div>
        <p className="text-center text-xs text-muted">
          © {new Date().getFullYear()} Visão Sistêmica · {pt ? 'Acesso restrito à clínica e aos seus clientes' : 'Access limited to the clinic and its clients'}
        </p>
      </section>
    </main>
  );
}
