'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Dialog({ open, onClose, title, description, titleId, closeLabel, children, className, busy = false }: {
  open: boolean; onClose: () => void; title: string; description?: React.ReactNode; titleId: string; closeLabel: string;
  children: React.ReactNode; className?: string; busy?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (open && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    if (!open && dialog.open) dialog.close();
    return () => {
      if (dialog.open) dialog.close();
      trigger?.focus?.();
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-busy={busy}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}
      className={cn('m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-foreground shadow-[0_24px_64px_-12px_hsl(198_46%_10%/0.35)] backdrop:bg-[hsl(198_46%_8%/0.45)] backdrop:backdrop-blur-[2px]', className)}
    >
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-line bg-surface px-6 pb-4 pt-5">
        <div className="min-w-0">
          <h2 id={titleId} className="font-display text-lg font-medium">{title}</h2>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        <button type="button" disabled={busy} onClick={onClose} aria-label={closeLabel} className="-mr-2 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted transition-colors hover:bg-sunken hover:text-foreground disabled:opacity-40">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="px-6 pb-6 pt-5">{children}</div>
    </dialog>
  );
}
