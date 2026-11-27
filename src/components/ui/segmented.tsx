'use client';

import { cn } from '@/lib/utils';

/** Mutually exclusive options shown together (view switchers, remote/on-site). */
export function Segmented<T extends string>({ value, options, onChange, label, className, disabled }: {
  value: T; options: { value: T; label: React.ReactNode }[]; onChange: (value: T) => void; label: string; className?: string; disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex rounded-lg border border-line bg-raised p-0.5', className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn('h-8 flex-1 rounded-md px-3 text-sm font-semibold transition-colors disabled:opacity-50', active ? 'bg-surface text-foreground shadow-[0_1px_2px_hsl(var(--foreground)/0.12)]' : 'text-muted hover:text-foreground')}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
