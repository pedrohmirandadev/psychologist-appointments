'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { SidebarContent, type SidebarProps } from './sidebar';

/** Navigation sheet for small screens; a modal dialog keeps focus inside and closes on Escape. */
export function MobileNav({ open, onClose, ...props }: SidebarProps & { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  const pt = props.locale === 'pt-BR';
  return (
    <dialog
      ref={ref}
      aria-label={pt ? 'Navegação' : 'Navigation'}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="animate-sheet-in m-0 h-dvh max-h-none w-[min(86vw,300px)] border-r border-line bg-surface p-0 text-foreground shadow-2xl backdrop:bg-[hsl(198_46%_8%/0.4)] xl:hidden"
    >
      <div className="relative h-full px-4 pb-4 pt-5">
        <button type="button" onClick={onClose} aria-label={pt ? 'Fechar navegação' : 'Close navigation'} className="absolute right-3 top-4 z-10 grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-sunken hover:text-foreground">
          <X className="h-5 w-5" />
        </button>
        <SidebarContent {...props} onNavigate={onClose} />
      </div>
    </dialog>
  );
}
