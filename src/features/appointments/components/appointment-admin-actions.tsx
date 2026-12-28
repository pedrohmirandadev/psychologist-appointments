'use client';

import { useState, useTransition } from 'react';
import { Check, CircleX, ClipboardCheck, LoaderCircle, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { updateAppointmentRequestAction, updateAppointmentStatusAction } from '@/features/appointments/actions';
import type { ActionResult } from '@/lib/action-result';
import { useAppointmentWorkspace } from './appointment-workspace';
import { ConfirmDialog } from './confirm-dialog';

type Next = 'approved' | 'rejected' | 'completed' | 'cancelled';

export function AppointmentAdminActions({ id, status, request = false, locale }: { id: string; status: string; request?: boolean; locale: 'pt-BR' | 'en-US' }) {
  const { notify } = useAppointmentWorkspace();
  const [pending, startTransition] = useTransition();
  const [running, setRunning] = useState<Next | null>(null);
  const [confirming, setConfirming] = useState<'rejected' | 'cancelled' | null>(null);
  const [error, setError] = useState('');
  const pt = locale === 'pt-BR';

  const save = (next: Next): Promise<ActionResult> => (request && next !== 'completed'
    ? updateAppointmentRequestAction(id, next)
    : updateAppointmentStatusAction(id, next));
  const announce = (next: Next) => notify({
    approved: request ? (pt ? 'Pedido aprovado e incluído na agenda.' : 'Request approved and added to the schedule.') : (pt ? 'Atendimento aprovado.' : 'Appointment approved.'),
    rejected: request ? (pt ? 'Pedido recusado.' : 'Request rejected.') : (pt ? 'Atendimento recusado.' : 'Appointment rejected.'),
    completed: pt ? 'Atendimento concluído.' : 'Appointment completed.',
    cancelled: pt ? 'Atendimento cancelado.' : 'Appointment cancelled.',
  }[next]);
  const run = (next: Next) => {
    setError('');
    setRunning(next);
    startTransition(async () => {
      try {
        const result = await save(next);
        if (result.ok) announce(next);
        else setError(result.error);
      } catch {
        setError(pt ? 'Não foi possível atualizar. Verifique a conexão e tente novamente.' : 'Could not update. Check your connection and try again.');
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
        <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => setConfirming('rejected')}><CircleX />{pt ? 'Recusar' : 'Reject'}</Button>
      </>}
      {status === 'approved' && <Button type="button" size="sm" variant="secondary" disabled={pending} onClick={() => run('completed')}>{icon('completed', ClipboardCheck)}{pt ? 'Concluir' : 'Complete'}</Button>}
      {!request && <Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming('cancelled')}><X />{pt ? 'Cancelar' : 'Cancel'}</Button>}
      {error && <span role="alert" className="w-full max-w-prose text-sm text-danger">{error}</span>}
      {confirming && <ConfirmDialog locale={locale}
        title={confirming === 'cancelled' ? (pt ? 'Cancelar este atendimento?' : 'Cancel this appointment?') : request ? (pt ? 'Recusar este pedido?' : 'Reject this request?') : (pt ? 'Recusar este atendimento?' : 'Reject this appointment?')}
        confirmLabel={confirming === 'cancelled' ? (pt ? 'Cancelar atendimento' : 'Cancel appointment') : (pt ? 'Confirmar recusa' : 'Confirm rejection')}
        onConfirm={() => save(confirming)} onClose={() => setConfirming(null)} onDone={() => { announce(confirming); setConfirming(null); }}>
        {confirming === 'cancelled'
          ? (pt ? 'O horário fica livre. O registro continua no histórico como cancelado.' : 'The time becomes available. The record stays in the history as cancelled.')
          : request ? (pt ? 'O cliente verá o pedido como recusado.' : 'The client will see it as rejected.')
            : (pt ? 'O horário fica livre e o atendimento aparece como recusado.' : 'The time becomes available and the appointment shows as rejected.')}
      </ConfirmDialog>}
    </div>
  );
}
