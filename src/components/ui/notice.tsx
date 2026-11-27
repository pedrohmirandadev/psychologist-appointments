import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

const tones = {
  info: { className: 'border-line bg-raised text-foreground', icon: Info, iconClass: 'text-accent' },
  success: { className: 'status-approved', icon: CircleCheck, iconClass: '' },
  warning: { className: 'status-pending', icon: TriangleAlert, iconClass: '' },
  danger: { className: 'status-rejected', icon: CircleAlert, iconClass: '' },
} as const;

/** Inline message. Errors and warnings are announced (`alert`); success and info are polite (`status`). */
export function Notice({ tone = 'info', title, children, action, className }: {
  tone?: keyof typeof tones; title?: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string;
}) {
  const { className: toneClass, icon: Icon, iconClass } = tones[tone];
  return (
    <div role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'} className={cn('flex items-start gap-3 rounded-lg border px-4 py-3 text-sm', toneClass, className)}>
      <Icon aria-hidden="true" className={cn('mt-0.5 h-4 w-4 shrink-0', iconClass)} />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5', 'leading-6')}>{children}</div>}
      </div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}
