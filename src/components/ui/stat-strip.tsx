import { cn } from '@/lib/utils';

export type Stat = { label: string; value: React.ReactNode; hint?: React.ReactNode };

/** A single panel of related figures, separated by hairlines rather than split into separate cards. */
export function StatStrip({ items, className, label }: { items: Stat[]; className?: string; label?: string }) {
  const columns = items.length >= 4 ? 'grid-cols-2 xl:grid-cols-4' : items.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2';
  return (
    <section aria-label={label} className={cn('overflow-hidden rounded-xl border border-line bg-surface', className)}>
      <dl className={cn('grid gap-px bg-line', columns)}>
        {items.map((item) => (
          <div key={item.label} className="min-w-0 bg-surface px-4 py-3.5 sm:px-5 sm:py-4">
            <dt className="text-xs font-medium text-muted">{item.label}</dt>
            <dd className="mt-1.5 truncate font-display text-xl font-medium tabular-nums tracking-tight text-foreground sm:text-2xl">{item.value}</dd>
            {item.hint && <dd className="mt-0.5 text-xs text-muted">{item.hint}</dd>}
          </div>
        ))}
      </dl>
    </section>
  );
}
