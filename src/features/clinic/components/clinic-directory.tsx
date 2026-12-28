'use client';

import { useDeferredValue, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Cake, LoaderCircle, MapPin, Pencil, Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Field, FormActions } from '@/components/ui/field';
import { Input, Textarea } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { PageHeader, SectionHeading } from '@/components/ui/page-header';
import { clinicDate } from '@/lib/clinic-date';
import { capitalize, formatPlainDate } from '@/lib/format';
import { saveBirthdayAction, saveOnsiteDayAction, deleteClinicItemAction } from '../actions';

type Row = { id: string; name?: string; month?: number; day?: number; date?: string; start_time?: string; end_time?: string; location?: string; notes: string | null };

export function ClinicDirectory({ rows, kind, locale }: { rows: Row[]; kind: 'birthday' | 'onsite'; locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const birthday = kind === 'birthday';
  const router = useRouter();
  const [editing, setEditing] = useState<Row | null | undefined>();
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pending, startTransition] = useTransition();
  const search = useDeferredValue(query).toLocaleLowerCase();
  const filtered = rows.filter((row) => `${row.name ?? ''} ${row.location ?? ''} ${row.date ?? ''} ${row.notes ?? ''}`.toLocaleLowerCase().includes(search));
  const heading = birthday ? (pt ? 'Aniversários' : 'Birthdays') : (pt ? 'Dias presenciais' : 'On-site days');
  const description = birthday
    ? (pt ? 'Lembretes anuais por dia e mês, mais os aniversários do cadastro de clientes, que aparecem automaticamente.' : 'Yearly reminders by day and month, plus birthdays from client records, which appear automatically.')
    : (pt ? 'Datas, horários e locais de atendimento na clínica. Não bloqueiam sessões online nem substituem a disponibilidade.' : 'Dates, hours and locations for in-clinic sessions. They do not block remote sessions or replace availability.');
  const addButton = <Button type="button" onClick={() => { setEditing(null); setError(''); setSuccess(''); }}><Plus />{birthday ? (pt ? 'Novo aniversário' : 'New birthday') : (pt ? 'Novo dia presencial' : 'New on-site day')}</Button>;
  const edit = (row: Row) => { setEditing(row); setError(''); setSuccess(''); };

  function saved(text: string) { setEditing(undefined); setSuccess(text); router.refresh(); }

  return (
    <section className="space-y-5" aria-labelledby={birthday ? undefined : 'onsite-heading'}>
      {birthday ? <PageHeader title={heading} description={description} actions={addButton} /> : <SectionHeading id="onsite-heading" title={heading} description={description} actions={addButton} />}
      {success && <Notice tone="success">{success}</Notice>}
      {rows.length > 6 && (
        <div className="relative max-w-md">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input type="search" aria-label={pt ? 'Buscar registros' : 'Search records'} placeholder={birthday ? (pt ? 'Buscar por nome' : 'Search by name') : (pt ? 'Buscar por local ou data' : 'Search by location or date')} value={query} onChange={(event) => setQuery(event.target.value)} className="pl-9" />
        </div>
      )}
      {!filtered.length
        ? <EmptyState icon={birthday ? Cake : MapPin} title={query ? (pt ? 'Nenhum registro encontrado' : 'No records found') : birthday ? (pt ? 'Nenhum lembrete cadastrado' : 'No reminders yet') : (pt ? 'Nenhum dia presencial cadastrado' : 'No on-site days yet')} />
        : birthday ? <BirthdayList rows={filtered} locale={locale} onEdit={edit} /> : <OnsiteList rows={filtered} locale={locale} onEdit={edit} />}

      {editing !== undefined && (
        <Dialog open busy={pending} title={editing ? (pt ? `Editar ${birthday ? 'aniversário' : 'dia presencial'}` : `Edit ${birthday ? 'birthday' : 'on-site day'}`) : (birthday ? (pt ? 'Novo aniversário' : 'New birthday') : (pt ? 'Novo dia presencial' : 'New on-site day'))} titleId={`edit-${kind}`} closeLabel={pt ? 'Fechar' : 'Close'} onClose={() => setEditing(undefined)}>
          <form className="space-y-5" onSubmit={(event) => {
            event.preventDefault();
            const form = Object.fromEntries(new FormData(event.currentTarget));
            setError('');
            startTransition(async () => {
              try {
                if (birthday) await saveBirthdayAction({ ...form, id: editing?.id });
                else await saveOnsiteDayAction({ ...form, id: editing?.id });
                saved(pt ? 'Registro salvo.' : 'Record saved.');
              } catch { setError(pt ? 'Confira os campos e tente novamente.' : 'Check the fields and try again.'); }
            });
          }}>
            <fieldset disabled={pending} className="space-y-4">
              {birthday ? <>
                <Field label={pt ? 'Nome' : 'Name'} required><Input autoFocus required name="name" maxLength={200} defaultValue={editing?.name} /></Field>
                <div className="grid grid-cols-2 gap-4">
                  <Field label={pt ? 'Dia' : 'Day'} required><Input required type="number" min={1} max={31} name="day" defaultValue={editing?.day} /></Field>
                  <Field label={pt ? 'Mês' : 'Month'} required><Input required type="number" min={1} max={12} name="month" defaultValue={editing?.month} /></Field>
                </div>
              </> : <>
                <DatePicker mode="date" locale={locale} label={pt ? 'Data' : 'Date'} autoFocus required name="date" defaultValue={editing?.date ?? clinicDate()} />
                <div className="grid grid-cols-2 gap-4">
                  <Field label={pt ? 'Das' : 'From'} required><Input required type="time" name="startTime" defaultValue={editing?.start_time?.slice(0, 5) ?? '08:00'} /></Field>
                  <Field label={pt ? 'Até' : 'To'} required><Input required type="time" name="endTime" defaultValue={editing?.end_time?.slice(0, 5) ?? '18:00'} /></Field>
                </div>
                <Field label={pt ? 'Local' : 'Location'} required><Input required name="location" maxLength={250} defaultValue={editing?.location} /></Field>
              </>}
              <Field label={pt ? 'Observações' : 'Notes'}><Textarea name="notes" rows={2} maxLength={2000} defaultValue={editing?.notes ?? ''} /></Field>
            </fieldset>
            {error && <Notice tone="danger">{error}</Notice>}
            <FormActions className="justify-between">
              {editing?.id ? <Button type="button" variant="ghost" className="text-danger hover:bg-danger/10" disabled={pending} onClick={() => {
                if (!window.confirm(pt ? 'Excluir este registro? Esta ação não pode ser desfeita.' : 'Delete this record? This cannot be undone.')) return;
                startTransition(async () => {
                  try { await deleteClinicItemAction({ id: editing.id, kind }); saved(pt ? 'Registro excluído.' : 'Record deleted.'); }
                  catch { setError(pt ? 'Não foi possível excluir.' : 'Could not delete.'); }
                });
              }}>{pt ? 'Excluir' : 'Delete'}</Button> : <span />}
              <div className="flex gap-2">
                <Button type="button" variant="secondary" disabled={pending} onClick={() => setEditing(undefined)}>{pt ? 'Cancelar' : 'Cancel'}</Button>
                <Button type="submit" disabled={pending}>{pending && <LoaderCircle className="animate-spin" />}{pending ? (pt ? 'Salvando…' : 'Saving…') : (pt ? 'Salvar' : 'Save')}</Button>
              </div>
            </FormActions>
          </form>
        </Dialog>
      )}
    </section>
  );
}

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted opacity-70 transition hover:bg-sunken hover:text-foreground hover:opacity-100 focus-visible:opacity-100 group-hover:opacity-100"><Pencil className="h-4 w-4" /></button>;
}

function BirthdayList({ rows, locale, onEdit }: { rows: Row[]; locale: 'pt-BR' | 'en-US'; onEdit: (row: Row) => void }) {
  const pt = locale === 'pt-BR';
  const months = Array.from({ length: 12 }, (_, index) => index + 1).map((month) => ({
    month,
    label: capitalize(new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, month - 1, 15)))),
    rows: rows.filter((row) => row.month === month).sort((a, b) => (a.day ?? 0) - (b.day ?? 0)),
  })).filter((group) => group.rows.length);
  const current = Number(clinicDate().slice(5, 7));
  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {months.map((group) => (
        <Card key={group.month} className={group.month === current ? 'border-primary/40' : undefined}>
          <CardHeader className="py-3">
            <CardTitle>{group.label}</CardTitle>
            {group.month === current && <span className="text-xs font-semibold text-accent">{pt ? 'Mês atual' : 'This month'}</span>}
          </CardHeader>
          <ul className="divide-y divide-line">
            {group.rows.map((row) => (
              <li key={row.id} className="group flex items-center gap-3 px-5 py-2.5">
                <span className="w-7 shrink-0 font-display text-sm font-medium tabular-nums text-muted">{String(row.day).padStart(2, '0')}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{row.name}</p>
                  {row.notes && <p className="truncate text-xs text-muted">{row.notes}</p>}
                </div>
                <EditButton label={`${pt ? 'Editar' : 'Edit'} ${row.name}`} onClick={() => onEdit(row)} />
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function OnsiteList({ rows, locale, onEdit }: { rows: Row[]; locale: 'pt-BR' | 'en-US'; onEdit: (row: Row) => void }) {
  const pt = locale === 'pt-BR';
  const today = clinicDate();
  const upcoming = rows.filter((row) => (row.date ?? '') >= today).sort((a, b) => (a.date ?? '').localeCompare(b.date ?? ''));
  const past = rows.filter((row) => (row.date ?? '') < today);
  const list = (items: Row[]) => (
    <ul className="divide-y divide-line">
      {items.map((row) => (
        <li key={row.id} className="group grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-4 px-5 py-3">
          <div>
            <p className="text-sm font-medium">{capitalize(formatPlainDate(row.date ?? today, locale, 'weekday'))}</p>
            <p className="text-xs tabular-nums text-muted">{row.start_time?.slice(0, 5)}–{row.end_time?.slice(0, 5)}</p>
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm">{row.location}</p>
            {row.notes && <p className="truncate text-xs text-muted">{row.notes}</p>}
          </div>
          <EditButton label={`${pt ? 'Editar' : 'Edit'} ${row.location}`} onClick={() => onEdit(row)} />
        </li>
      ))}
    </ul>
  );
  return (
    <Card className="overflow-hidden">
      {upcoming.length ? list(upcoming) : <p className="px-5 py-4 text-sm text-muted">{pt ? 'Nenhum dia presencial a partir de hoje.' : 'No on-site days from today on.'}</p>}
      {past.length > 0 && (
        <details className="border-t border-line">
          <summary className="cursor-pointer px-5 py-2.5 text-sm font-medium text-muted hover:bg-raised">{pt ? `Dias anteriores (${past.length})` : `Past days (${past.length})`}</summary>
          <div className="border-t border-line bg-raised/40">{list(past)}</div>
        </details>
      )}
    </Card>
  );
}
