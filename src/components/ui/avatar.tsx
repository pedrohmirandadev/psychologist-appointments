import { cn } from '@/lib/utils';
import { initials } from '@/lib/format';

export function Avatar({ name, className }: { name: string | null | undefined; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary/12 font-display text-xs font-medium text-accent', className)}>
      {initials(name)}
    </span>
  );
}
