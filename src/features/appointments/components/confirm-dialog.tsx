'use client';

import { useId, useState, useTransition } from 'react';
import { LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { FormActions } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import type { ActionResult } from '@/lib/action-result';
import type { Locale } from '@/lib/i18n';

/** Asks before a change that is hard to undo, and stays open with the reason if it fails. */
export function ConfirmDialog({ locale, title, children, confirmLabel, onConfirm, onDone, onClose }: {
  locale: Locale; title: string; children: React.ReactNode; confirmLabel: string;
  onConfirm: () => Promise<ActionResult>; onDone: () => void; onClose: () => void;
}) {
  const pt = locale === 'pt-BR';
  const titleId = useId();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState('');

  function confirm() {
    setError('');
    startTransition(async () => {
      const result = await onConfirm().catch((): ActionResult => ({ ok: false, error: pt ? 'Não foi possível concluir. Verifique a conexão e tente novamente.' : 'Could not finish. Check your connection and try again.' }));
      if (result.ok) onDone();
      else setError(result.error);
    });
  }

  return (
    <Dialog open busy={pending} onClose={onClose} title={title} titleId={titleId} closeLabel={pt ? 'Fechar confirmação' : 'Close confirmation'} className="max-w-md">
      <div className="space-y-4">
        <div className="text-sm leading-6">{children}</div>
        {error && <Notice tone="danger">{error}</Notice>}
        <FormActions>
          <Button type="button" variant="secondary" disabled={pending} onClick={onClose}>{pt ? 'Voltar' : 'Go back'}</Button>
          <Button type="button" variant="danger" disabled={pending} onClick={confirm}>{pending && <LoaderCircle className="animate-spin" />}{confirmLabel}</Button>
        </FormActions>
      </div>
    </Dialog>
  );
}
