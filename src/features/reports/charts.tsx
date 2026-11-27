'use client';

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartLine } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';

export type RevenuePoint = { label: string; revenue: number };

export function RevenueChart({ title, locale, data }: { title: string; locale: 'pt-BR' | 'en-US'; data: RevenuePoint[] }) {
  const pt = locale === 'pt-BR';
  const compact = new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });
  const full = new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' });
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="h-72 pl-1 sm:h-80">
        {data.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }} accessibilityLayer>
              <defs>
                <linearGradient id="clinic-revenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10} tick={{ fill: 'hsl(var(--muted))', fontSize: 12 }} />
              <YAxis axisLine={false} tickLine={false} width={64} tick={{ fill: 'hsl(var(--muted))', fontSize: 12 }} tickFormatter={(value: number) => compact.format(value)} />
              <Tooltip
                cursor={{ stroke: 'hsl(var(--border-strong))', strokeDasharray: '3 3' }}
                formatter={(value) => [full.format(Number(value)), pt ? 'Valor confirmado' : 'Confirmed value']}
                contentStyle={{ background: 'hsl(var(--surface))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--foreground))', boxShadow: '0 8px 24px -8px hsl(198 46% 10% / 0.25)', fontSize: 13 }}
                labelStyle={{ color: 'hsl(var(--muted))', marginBottom: 2 }}
              />
              <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} fill="url(#clinic-revenue)" dot={{ r: 3, fill: 'hsl(var(--surface))', stroke: 'hsl(var(--primary))', strokeWidth: 2 }} activeDot={{ r: 5, fill: 'hsl(var(--primary))', stroke: 'hsl(var(--surface))', strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        ) : <div className="grid h-full place-items-center"><EmptyState className="w-full" compact icon={ChartLine} title={pt ? 'Sem valores confirmados no período' : 'No confirmed values in this range'} /></div>}
      </CardContent>
    </Card>
  );
}
