import { cn } from '@/lib/utils';
import { statusLabel, statusTone } from '@/lib/status';
import type { Locale } from '@/lib/i18n';

/** Status pill: a solid dot plus a text label, so state never relies on color alone. */
export function StatusBadge({ status, locale, className }: { status: string; locale: Locale; className?: string }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-semibold leading-5', statusTone(status), className)}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--dot)]" />
      {statusLabel(status, locale)}
    </span>
  );
}

export function Tag({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-md bg-sunken px-1.5 py-0.5 text-xs font-medium text-muted', className)}>{children}</span>;
}
