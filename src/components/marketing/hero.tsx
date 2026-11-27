import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { BrandLogo } from '@/components/brand-logo';
import { cn } from '@/lib/utils';
import { getDictionary } from '@/lib/i18n';
import { getRequestLocale } from '@/lib/request-locale';
import { CalendarDays, CheckCircle2, Globe2, LayoutDashboard } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

export default async function Hero() {
  const locale = await getRequestLocale();
  const t = getDictionary(locale);
  const featureCards = locale === 'pt-BR'
    ? [
        { title: 'Admin', desc: 'Criar, aprovar, bloquear e auditar.', icon: LayoutDashboard, tone: 'from-indigo-500/20 to-cyan-500/10' },
        { title: 'Cliente', desc: 'Solicitar horários em slots válidos.', icon: CalendarDays, tone: 'from-emerald-500/20 to-lime-500/10' },
        { title: 'Bilingue', desc: 'PT-BR por padrão, EN-US no toggle.', icon: Globe2, tone: 'from-fuchsia-500/20 to-amber-500/10' },
      ]
    : [
        { title: 'Admin', desc: 'Create, approve, block, and audit.', icon: LayoutDashboard, tone: 'from-indigo-500/20 to-cyan-500/10' },
        { title: 'Client', desc: 'Request time slots only when available.', icon: CalendarDays, tone: 'from-emerald-500/20 to-lime-500/10' },
        { title: 'Bilingual', desc: 'PT-BR by default, EN-US with the toggle.', icon: Globe2, tone: 'from-fuchsia-500/20 to-amber-500/10' },
      ];

  return (
    <section className="relative overflow-hidden">
      <div className="mx-auto max-w-7xl px-6 py-8 lg:px-8 lg:py-10">
        <div className="flex flex-col gap-8 rounded-[2rem] border border-white/10 bg-white/5 p-6 shadow-2xl shadow-black/30 backdrop-blur-xl lg:p-10">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-3xl">
              <BrandLogo />
              <Badge className="mt-6 bg-white/10 text-white/85">
                {locale === 'pt-BR' ? 'Sistema de Gestão de Agendamentos' : 'Appointment Management System'}
              </Badge>
              <h1 className="mt-5 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                {t.dashboard.welcome}
              </h1>
              <p className="mt-4 max-w-2xl text-lg text-white/70">{t.dashboard.hero}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/dashboard" className={cn('inline-flex h-11 items-center justify-center rounded-xl bg-[hsl(var(--primary))] px-5 text-sm font-medium text-white shadow-lg shadow-indigo-500/20 transition hover:brightness-110')}>
                  {locale === 'pt-BR' ? 'Entrar no painel' : 'Open dashboard'}
                </Link>
                <Link href="/calendar" className={cn('inline-flex h-11 items-center justify-center rounded-xl border border-white/10 bg-white/10 px-5 text-sm font-medium text-white transition hover:bg-white/20')}>
                  {locale === 'pt-BR' ? 'Ver calendário' : 'View calendar'}
                </Link>
              </div>
            </div>
            <div className="grid gap-4 lg:w-[420px]">
              {featureCards.map(({ title, desc, icon: Icon, tone }) => (
                <Card key={title} className={`border-white/10 bg-gradient-to-br ${tone}`}>
                  <CardContent className="flex items-center gap-4 p-5">
                    <div className="rounded-2xl bg-white/10 p-3">
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <div className="text-base font-semibold text-white">{title}</div>
                      <div className="text-sm text-white/70">{desc}</div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
          <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
            <Card className="overflow-hidden">
              <CardContent className="p-0">
                <Image
                  src="/branding/hero-reference.png"
                  alt="Inspiração visual do sistema"
                  width={1600}
                  height={1000}
                  className="h-full w-full object-cover"
                  priority
                />
              </CardContent>
            </Card>
            <div className="grid gap-5">
              <Card>
                <CardContent className="space-y-3">
                  <div className="text-sm uppercase tracking-[0.24em] text-white/45">Fluidez</div>
                  <div className="text-2xl font-semibold text-white">Calendário com foco em uso real.</div>
                  <p className="text-sm text-white/70">
                    Visualizações por dia, semana e mês, com filtros, drag and drop, resize e bloqueios.
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="text-sm font-medium">RLS e segurança por perfil</span>
                  </div>
                  <p className="text-sm text-white/70">
                    Acesso controlado no banco com Supabase, evitando vazamento de dados entre admin e client.
                  </p>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
