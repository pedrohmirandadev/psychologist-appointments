'use client';

import { useEffect, useId, useState } from 'react';
import { Check, LoaderCircle, UserRoundPlus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { searchClientsAction } from '../actions';
import type { ClientOption } from '../types';

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

export function ClientCombobox({ clients, value, onChange, locale, disabled }: {
  clients: ClientOption[]; value: { id: string; name: string };
  onChange: (value: { id: string; name: string }, client: ClientOption | null) => void;
  locale: 'pt-BR' | 'en-US'; disabled?: boolean;
}) {
  const id = useId();
  const pt = locale === 'pt-BR';
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [remoteResults, setRemoteResults] = useState<ClientOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const query = value.name.trim();
  const candidates = [...new Map([...clients, ...remoteResults].map((client) => [client.id, client])).values()]
    .filter((client) => normalize(client.full_name).includes(normalize(query))).slice(0, 8);
  const canCreate = query.length >= 2 && !candidates.some((client) => normalize(client.full_name) === normalize(query));
  const optionCount = candidates.length + (canCreate ? 1 : 0);

  useEffect(() => {
    if (!open || query.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const found = await searchClientsAction(query);
        if (!cancelled) { setRemoteResults(found); setSearchError(false); }
      } catch { if (!cancelled) setSearchError(true); }
      finally { if (!cancelled) setSearching(false); }
    }, 220);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [open, query]);

  function choose(index: number) {
    const client = candidates[index];
    onChange(client ? { id: client.id, name: client.full_name } : { id: '', name: query }, client ?? null);
    setOpen(false);
    setActive(-1);
    setSearching(false);
  }

  const listbox = open && <div id={`${id}-options`} role="listbox" aria-label={pt ? 'Clientes e novo cadastro' : 'Clients and new client'}
      className="absolute left-0 right-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-[0_12px_32px_-8px_hsl(198_46%_10%/0.28)]">
      {candidates.map((client, index) => <button key={client.id} type="button" role="option" id={`${id}-option-${index}`} tabIndex={-1}
        aria-selected={value.id === client.id} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(index)}
        className={cn('flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left hover:bg-sunken', active === index && 'bg-sunken')}>
        <span className="min-w-0"><span className="block truncate text-sm font-medium">{client.full_name}</span><span className="block text-xs text-muted">{client.phone || (client.cpf ? `${pt ? 'CPF final' : 'CPF ending'} ${client.cpf.slice(-4)}` : (pt ? 'Cadastro existente' : 'Existing record'))}</span></span>
        {value.id === client.id && <Check className="h-4 w-4 text-accent" />}
      </button>)}
      {canCreate && <button type="button" role="option" id={`${id}-option-${candidates.length}`} aria-selected={false} tabIndex={-1}
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(candidates.length)}
        className={cn('flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-accent hover:bg-primary/10', active === candidates.length && 'bg-primary/10')}>
        <UserRoundPlus className="h-4 w-4 shrink-0" /><span className="min-w-0"><span className="block truncate text-sm font-semibold">{pt ? `Usar “${query}”` : `Use “${query}”`}</span><span className="block text-xs text-muted">{pt ? 'Criar cliente ao salvar o atendimento' : 'Create client when saving the appointment'}</span></span>
      </button>}
      {!optionCount && <p className="px-3 py-4 text-xs text-muted">{pt ? 'Digite pelo menos 2 caracteres para buscar ou criar um cliente.' : 'Enter at least 2 characters to find or create a client.'}</p>}
      {searchError && <p role="status" className="px-3 py-2 text-xs text-muted">{pt ? 'Não foi possível atualizar as sugestões. Você pode continuar com o nome.' : 'Could not update suggestions. You can continue with the name.'}</p>}
    </div>;

  return <div className="grid gap-1.5">
    <label htmlFor={id} className="text-sm font-medium text-foreground">{pt ? 'Cliente' : 'Client'}<span aria-hidden="true" className="ml-0.5 text-muted">*</span></label>
    <div className="relative">
      <Input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-options`}
        aria-activedescendant={open && active >= 0 ? `${id}-option-${active}` : undefined}
        aria-describedby={`${id}-help`} autoComplete="off" required minLength={2} maxLength={160} disabled={disabled}
        value={value.name} placeholder={pt ? 'Digite o nome ou escolha um cliente' : 'Enter a name or choose a client'}
        className="pr-10" onFocus={() => setOpen(true)} onBlur={() => {
          const exact = candidates.filter((client) => normalize(client.full_name) === normalize(query));
          if (!value.id && exact.length === 1) onChange({ id: exact[0].id, name: exact[0].full_name }, exact[0]);
          setOpen(false); setSearching(false);
        }}
        onChange={(event) => { onChange({ id: '', name: event.target.value }, null); setRemoteResults([]); setActive(-1); setOpen(true); setSearchError(false); }}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); if (optionCount) setActive((index) => Math.min(index + 1, optionCount - 1)); }
          if (event.key === 'ArrowUp') { event.preventDefault(); if (optionCount) setActive((index) => Math.max(0, index - 1)); }
          if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); }
          if (event.key === 'Enter' && open && active >= 0) { event.preventDefault(); choose(active); }
          if (event.key === 'Enter' && open && active < 0) {
            const exact = candidates.flatMap((client, index) => normalize(client.full_name) === normalize(query) ? [index] : []);
            if (exact.length === 1) { event.preventDefault(); choose(exact[0]); }
          }
        }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-accent">
        {searching ? <LoaderCircle className="h-4 w-4 animate-spin" /> : value.id ? <Check className="h-4 w-4" /> : null}
      </div>
      {listbox}
    </div>
    <p id={`${id}-help`} className="text-xs text-muted">{value.id
      ? (pt ? 'Cliente existente selecionado.' : 'Existing client selected.')
      : (pt ? 'Se o cliente for novo, o cadastro será criado ao salvar. Só o nome é necessário.' : 'New clients are created when you save. Only a name is needed.')}</p>
  </div>;
}
