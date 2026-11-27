import { cn } from '@/lib/utils';

/** Label, control, hint and error in one consistent stack. The label wraps the control for implicit association. */
export function Field({ label, hint, error, required, className, children }: {
  label: React.ReactNode; hint?: React.ReactNode; error?: string; required?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <label className={cn('grid content-start gap-1.5', className)}>
      <span className="text-sm font-medium text-foreground">
        {label}
        {required && <span aria-hidden="true" className="ml-0.5 text-muted">*</span>}
      </span>
      {children}
      {hint && !error && <span className="text-xs text-muted">{hint}</span>}
      {error && <span role="alert" className="text-xs font-medium text-danger">{error}</span>}
    </label>
  );
}

export function FormActions({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4', className)}>{children}</div>;
}
