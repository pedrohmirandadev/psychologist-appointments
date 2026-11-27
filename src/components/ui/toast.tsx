'use client';

import { useEffect } from 'react';
import { CircleCheck } from 'lucide-react';

/** Transient confirmation that names the completed action, then dismisses itself. */
export function Toast({ message, onDismiss, duration = 4500 }: { message: string; onDismiss: () => void; duration?: number }) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, duration);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss, duration]);
  return (
    <div role="status" className="animate-toast-in fixed bottom-4 right-4 z-[70] flex max-w-sm items-center gap-2.5 rounded-lg border border-line bg-surface px-4 py-3 text-sm font-medium text-foreground shadow-[0_12px_32px_-8px_hsl(198_46%_10%/0.3)]">
      <CircleCheck aria-hidden="true" className="h-4 w-4 shrink-0 text-sage" />
      {message}
    </div>
  );
}
