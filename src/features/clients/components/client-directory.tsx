'use client';

import { useDeferredValue, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, Mail, Phone, Plus, Search, UserRound } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Notice } from '@/components/ui/notice';
import { PageHeader } from '@/components/ui/page-header';
import { StatStrip } from '@/components/ui/stat-strip';
import { Tag } from '@/components/ui/status-badge';
import { formatCurrency } from '@/lib/format';
import { ClientForm } from './client-form';
import { filterClients } from '../search';
import { hasIntakeNotes } from '@/features/intake/notes';
import type { Client } from '../types';

export function ClientDirectory({ clients, locale }: { clients: Client[]; locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Client | null | undefined>(undefined);
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const deferredQuery = useDeferredValue(query);
  const filtered = filterClients(clients, deferredQuery);

  return (
    <div className="space-y-8">
      <PageHeader
        title={pt ? 'Clientes' : 'Clients'}
        description={pt ? 'Um cadastro simples para cada pessoa atendida. Só o nome é obrigatório; o restante pode ser completado depois ou ao agendar.' : 'A simple record for each person in care. Only the name is required; add the rest later or while scheduling.'}
        actions={<Button type="button" onClick={() => { setEditing(null); setSuccess(''); }}><Plus />{pt ? 'Novo cliente' : 'New client'}</Button>}
      />
      <StatStrip label={pt ? 'Resumo' : 'Summary'} items={[
        { label: pt ? 'Clientes cadastrados' : 'Registered clients', value: clients.length },
        { label: pt ? 'Sem telefone ou e-mail' : 'Missing phone or email', value: clients.filter((client) => !client.phone && !client.email).length },
        { label: pt ? 'Com CPF' : 'With CPF', value: clients.filter((client) => Boolean(client.cpf)).length },
      ]} />
      {success && <Notice tone="success">{success}</Notice>}

      <section aria-label={pt ? 'Diretório de clientes' : 'Client directory'} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input type="search" aria-label={pt ? 'Buscar clientes por nome, telefone, e-mail ou CPF' : 'Search clients by name, phone, email or CPF'} className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={pt ? 'Nome, telefone, e-mail ou CPF' : 'Name, phone, email or CPF'} />
          </div>
          <p aria-live="polite" className="text-sm text-muted">{filtered.length} {pt ? (filtered.length === 1 ? 'cadastro' : 'cadastros') : (filtered.length === 1 ? 'record' : 'records')}</p>
        </div>
        {filtered.length ? (
          <Card className="overflow-hidden">
            <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_1.5rem] gap-4 border-b border-line bg-raised px-5 py-2.5 text-xs font-medium text-muted md:grid">
              <span>{pt ? 'Nome' : 'Name'}</span><span>{pt ? 'Contato' : 'Contact'}</span><span>{pt ? 'Valores (online / presencial)' : 'Prices (remote / on-site)'}</span><span />
            </div>
            <ul className="divide-y divide-line">
              {filtered.map((client) => (
                <li key={client.id}>
                  <button type="button" onClick={() => { setEditing(client); setSuccess(''); }} className="group grid w-full grid-cols-[minmax(0,1fr)_1.5rem] items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-raised focus-visible:bg-raised focus-visible:outline-none md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_1.5rem]">
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar name={client.full_name} />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{client.full_name}</span>
                        <span className="flex flex-wrap gap-1.5 pt-0.5">
                          {client.cpf ? <span className="text-xs text-muted">CPF ···{client.cpf.slice(-4)}</span> : <span className="text-xs text-muted">{pt ? 'Cadastro simples' : 'Simple record'}</span>}
                          {client.invoice_required && <Tag>{pt ? 'Pede NF' : 'Needs invoice'}</Tag>}
                          {hasIntakeNotes(client.notes) && <Tag className="bg-primary/10 text-accent">{pt ? 'Ficha recebida' : 'Intake form'}</Tag>}
                        </span>
                      </span>
                    </span>
                    <span className="hidden min-w-0 space-y-0.5 text-sm md:block">
                      <span className="flex items-center gap-2 truncate"><Phone className="h-3.5 w-3.5 shrink-0 text-muted" />{client.phone || <span className="text-muted">{pt ? 'Sem telefone' : 'No phone'}</span>}</span>
                      <span className="flex items-center gap-2 truncate"><Mail className="h-3.5 w-3.5 shrink-0 text-muted" /><span className="truncate">{client.email || <span className="text-muted">{pt ? 'Sem e-mail' : 'No email'}</span>}</span></span>
                    </span>
                    <span className="hidden text-sm tabular-nums md:block">
                      {client.default_remote_price == null && client.default_onsite_price == null
                        ? <span className="text-muted">{pt ? 'Valor do serviço' : 'Service price'}</span>
                        : <>{client.default_remote_price == null ? '—' : formatCurrency(client.default_remote_price, locale)} <span className="text-muted">/</span> {client.default_onsite_price == null ? '—' : formatCurrency(client.default_onsite_price, locale)}</>}
                    </span>
                    <ChevronRight aria-hidden="true" className="h-4 w-4 text-muted transition-transform group-hover:translate-x-0.5" />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState icon={UserRound}
            title={query ? (pt ? 'Nenhum cliente encontrado' : 'No clients found') : (pt ? 'Nenhum cliente cadastrado' : 'No clients yet')}
            description={query ? (pt ? 'Confira a grafia ou busque por telefone ou CPF.' : 'Check the spelling or search by phone or CPF.') : (pt ? 'Cadastre aqui ou digite o nome ao agendar um atendimento.' : 'Add one here or type a name while scheduling.')}
            action={!query && <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(null)}><Plus />{pt ? 'Novo cliente' : 'New client'}</Button>} />
        )}
      </section>

      {editing !== undefined && (
        <Dialog open busy={busy} onClose={() => setEditing(undefined)} title={editing ? editing.full_name : (pt ? 'Novo cliente' : 'New client')} description={editing ? (pt ? 'Editar cadastro' : 'Edit record') : (pt ? 'Só o nome é obrigatório.' : 'Only the name is required.')} titleId="client-editor-title" closeLabel={pt ? 'Fechar cadastro' : 'Close client editor'} className="max-w-2xl">
          <ClientForm client={editing} locale={locale} onBusyChange={setBusy} onCancel={() => setEditing(undefined)} onSaved={() => { setSuccess(pt ? 'Cadastro salvo.' : 'Client saved.'); setEditing(undefined); router.refresh(); }} />
        </Dialog>
      )}
    </div>
  );
}
