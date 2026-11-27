import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

export function EmptyState({ icon: Icon, title, description, action, className, compact = false }: {
  icon?: LucideIcon; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string; compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center rounded-lg border border-dashed border-line-strong/70 text-center', compact ? 'px-4 py-6' : 'px-6 py-10', className)}>
      {Icon && (
        <span aria-hidden="true" className="mb-3 grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-accent">
          <Icon className="h-5 w-5" strokeWidth={1.8} />
        </span>
      )}
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
