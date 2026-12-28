'use client';

import { useCallback, useState, useTransition } from 'react';
import { Clock3, LoaderCircle, Pencil, Star, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormActions } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Tag } from '@/components/ui/status-badge';
import { Toast } from '@/components/ui/toast';
import type { ActionResult } from '@/lib/action-result';
import { formatCurrency } from '@/lib/format';
import { deleteServiceAction, setDefaultServiceAction } from '../type-actions';
import type { AppointmentTypeRow } from '../type-schema';
import { AppointmentTypeForm } from './appointment-type-form';

const iconButton = 'grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-sunken hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-40';

export function AppointmentTypeList({ services, locale }: { services: AppointmentTypeRow[]; locale: 'pt-BR' | 'en-US' }) {
  const pt = locale === 'pt-BR';
  const [editing, setEditing] = useState<AppointmentTypeRow | null>(null);
  const [removing, setRemoving] = useState<AppointmentTypeRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [pending, startTransition] = useTransition();
  const dismissToast = useCallback(() => setToast(''), []);

  function run(action: () => Promise<ActionResult>, onDone: () => void) {
    setError('');
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) onDone();
        else setError(result.error);
      } catch {
        setError(pt ? 'Não foi possível concluir. Verifique a conexão e tente novamente.' : 'Something went wrong. Check your connection and try again.');
      }
    });
  }

  return (
    <>
      {error && !removing && <div className="px-5 pt-4"><Notice tone="danger">{error}</Notice></div>}
      {services.length > 0 && <ul className="divide-y divide-line">
        {services.map((service) => (
          <li key={service.id} className="px-5 py-4">
            <div className="flex items-start gap-4">
              <span aria-hidden="true" className="mt-1.5 h-3 w-3 shrink-0 rounded-full ring-4 ring-raised" style={{ backgroundColor: service.color }} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{service.name}</p>
                  {service.is_default && <Tag className="bg-primary/12 text-accent"><Star aria-hidden="true" className="h-3 w-3" />{pt ? 'Padrão' : 'Default'}</Tag>}
                  <Tag>{service.is_remote === null ? (pt ? 'Online ou presencial' : 'Online or on-site') : service.is_remote ? 'Online' : (pt ? 'Presencial' : 'On-site')}</Tag>
                  {!service.is_active && <Tag>{pt ? 'Inativo' : 'Inactive'}</Tag>}
                </div>
                {service.description && <p className="mt-0.5 text-sm text-muted">{service.description}</p>}
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold tabular-nums">{formatCurrency(service.default_price, locale)}</p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-muted"><Clock3 aria-hidden="true" className="h-3.5 w-3.5" />{service.default_duration} min</p>
              </div>
            </div>
            <div className="mt-2 flex items-center justify-end gap-1">
              {/* Inactive services never reach the new-appointment dialog, so they cannot be its default. */}
              {!service.is_default && service.is_active && (
                <Button type="button" variant="ghost" size="sm" disabled={pending} aria-label={`${pt ? 'Tornar padrão' : 'Make default'}: ${service.name}`}
                  onClick={() => run(() => setDefaultServiceAction(service.id), () => setToast(pt ? `${service.name} agora é o serviço padrão.` : `${service.name} is now the default service.`))}>
                  <Star />{pt ? 'Tornar padrão' : 'Make default'}
                </Button>
              )}
              <button type="button" disabled={pending} className={iconButton} aria-label={`${pt ? 'Editar' : 'Edit'} ${service.name}`} title={pt ? 'Editar' : 'Edit'} onClick={() => { setError(''); setEditing(service); }}><Pencil className="h-4 w-4" /></button>
              <button type="button" disabled={pending} className={iconButton} aria-label={`${pt ? 'Remover' : 'Remove'} ${service.name}`} title={pt ? 'Remover' : 'Remove'} onClick={() => { setError(''); setRemoving(service); }}><Trash2 className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
      </ul>}

      {editing && (
        <Dialog open busy={saving} title={pt ? 'Editar serviço' : 'Edit service'} description={pt ? 'Atendimentos já marcados mantêm a duração e o valor combinados.' : 'Existing appointments keep their agreed duration and price.'} titleId="edit-service" closeLabel={pt ? 'Fechar' : 'Close'} onClose={() => setEditing(null)}>
          <AppointmentTypeForm key={editing.id} locale={locale} service={editing} onPendingChange={setSaving} onCancel={() => setEditing(null)}
            onSaved={() => { setEditing(null); setToast(pt ? 'Serviço atualizado.' : 'Service updated.'); }} />
        </Dialog>
      )}

      {removing && (
        <Dialog open busy={pending} title={pt ? `Remover ${removing.name}?` : `Remove ${removing.name}?`} titleId="remove-service" closeLabel={pt ? 'Fechar' : 'Close'} onClose={() => { setRemoving(null); setError(''); }}>
          <div className="space-y-4">
            <p className="text-sm leading-6">{pt ? 'Os atendimentos existentes são mantidos, com data e valor, e só perdem o vínculo com este serviço. Esta ação não pode ser desfeita.' : 'Existing appointments are kept, with their date and price, and only lose the link to this service. This cannot be undone.'}</p>
            {removing.is_default && <p className="text-sm leading-6 text-muted">{pt ? 'Este é o serviço padrão. Depois de removê-lo, escolha outro para preencher os novos atendimentos.' : 'This is the default service. After removing it, choose another one to prefill new appointments.'}</p>}
            {error && <Notice tone="danger">{error}</Notice>}
            <FormActions>
              <Button type="button" variant="secondary" disabled={pending} onClick={() => { setRemoving(null); setError(''); }}>{pt ? 'Cancelar' : 'Cancel'}</Button>
              <Button type="button" variant="danger" disabled={pending} onClick={() => run(() => deleteServiceAction(removing.id), () => { setRemoving(null); setToast(pt ? 'Serviço removido.' : 'Service removed.'); })}>
                {pending && <LoaderCircle className="animate-spin" />}{pending ? (pt ? 'Removendo…' : 'Removing…') : (pt ? 'Remover serviço' : 'Remove service')}
              </Button>
            </FormActions>
          </div>
        </Dialog>
      )}
      {toast && <Toast message={toast} onDismiss={dismissToast} />}
    </>
  );
}
