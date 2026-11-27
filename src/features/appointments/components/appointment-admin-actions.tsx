'use client';

import { useState, useTransition } from 'react';
import { Check, CircleX, ClipboardCheck, LoaderCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { updateAppointmentRequestAction, updateAppointmentStatusAction } from '@/features/appointments/actions';

type Next = 'approved' | 'rejected' | 'completed' | 'cancelled';

export function AppointmentAdminActions({ id, status, request = false, locale }: { id: string; status: string; request?: boolean; locale: 'pt-BR' | 'en-US' }) {
  const [pending, startTransition] = useTransition();
  const [running, setRunning] = useState<Next | null>(null);
  const [error, setError] = useState('');
  const pt = locale === 'pt-BR';
  const run = (next: Next) => {
    if ((next === 'rejected' || next === 'cancelled') && !window.confirm(next === 'rejected'
      ? (pt ? 'Recusar este pedido? O cliente verá o pedido como recusado.' : 'Reject this request? The client will see it as rejected.')
      : (pt ? 'Cancelar este atendimento? Ele sai da agenda.' : 'Cancel this appointment? It will be removed from the schedule.'))) return;
    setError('');
    setRunning(next);
    startTransition(async () => {
      try {
        if (request) await updateAppointmentRequestAction(id, next as 'approved' | 'rejected' | 'cancelled');
        else await updateAppointmentStatusAction(id, next);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : (pt ? 'Não foi possível atualizar.' : 'Could not update.'));
      } finally {
        setRunning(null);
      }
    });
  };
  const icon = (next: Next, Icon: typeof Check) => (pending && running === next ? <LoaderCircle className="animate-spin" /> : <Icon />);
  if (status !== 'pending' && status !== 'approved') return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === 'pending' && <>
        <Button type="button" size="sm" disabled={pending} onClick={() => run('approved')}>{icon('approved', Check)}{pt ? 'Aprovar' : 'Approve'}</Button>
        <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => run('rejected')}>{icon('rejected', CircleX)}{pt ? 'Recusar' : 'Reject'}</Button>
      </>}
      {status === 'approved' && <>
        <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => run('completed')}>{icon('completed', ClipboardCheck)}{pt ? 'Concluir' : 'Complete'}</Button>
        <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => run('cancelled')}>{icon('cancelled', X)}{pt ? 'Cancelar' : 'Cancel'}</Button>
      </>}
      {error && <span role="alert" className="w-full text-sm text-danger">{error}</span>}
    </div>
  );
}
