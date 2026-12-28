import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { SectionHeading } from '@/components/ui/page-header';
import { Tag } from '@/components/ui/status-badge';
import type { BirthdaySource } from '@/features/dashboard/summary';
import { clinicDate } from '@/lib/clinic-date';
import { capitalize } from '@/lib/format';

/** Birthdays read from client records. They are edited in the client record, not here. */
export function ClientBirthdays({ rows, locale }: { rows: BirthdaySource[]; locale: 'pt-BR' | 'en-US' }) {
  if (!rows.length) return null;
  const pt = locale === 'pt-BR';
  const current = Number(clinicDate().slice(5, 7));
  const months = Array.from({ length: 12 }, (_, index) => index + 1).map((month) => ({
    month,
    label: capitalize(new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month - 1, 15)))),
    rows: rows.filter((row) => row.month === month).sort((a, b) => a.day - b.day || a.name.localeCompare(b.name, locale)),
  })).filter((group) => group.rows.length);
  return (
    <section className="space-y-5" aria-labelledby="client-birthdays">
      <SectionHeading
        id="client-birthdays"
        title={pt ? 'Aniversários de clientes' : 'Client birthdays'}
        description={pt ? 'Preenchidos pela data de nascimento do cadastro. Para corrigir, edite o cliente.' : 'Filled in from the birth date on the client record. To correct one, edit the client.'}
        actions={<Link href="/clients" className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{pt ? 'Ver clientes' : 'View clients'}</Link>}
      />
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {months.map((group) => (
          <Card key={group.month} className={group.month === current ? 'border-primary/40' : undefined}>
            <CardHeader className="py-3">
              <CardTitle>{group.label}</CardTitle>
              {group.month === current && <span className="text-xs font-semibold text-accent">{pt ? 'Mês atual' : 'This month'}</span>}
            </CardHeader>
            <ul className="divide-y divide-line">
              {group.rows.map((row) => (
                <li key={row.id} className="flex items-center gap-3 px-5 py-2.5">
                  <span className="w-7 shrink-0 font-display text-sm font-medium tabular-nums text-muted">{String(row.day).padStart(2, '0')}</span>
                  <p className="min-w-0 flex-1 truncate text-sm font-medium">{row.name}</p>
                  <Tag>{pt ? 'Cliente' : 'Client'}</Tag>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
    </section>
  );
}
