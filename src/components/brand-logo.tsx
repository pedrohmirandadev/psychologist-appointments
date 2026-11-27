import Image from 'next/image';
import { cn } from '@/lib/utils';

const LOGO = '/branding/visao-sistemica-logo-trimmed.png';

/** Official logo lockup (transparent margins trimmed, mark untouched). */
export function BrandMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <span className={cn('inline-grid shrink-0 place-items-center rounded-lg dark:bg-white/92 dark:p-1', className)}>
      <Image src={LOGO} alt="" width={Math.round(size * 0.814)} height={size} priority className="h-auto w-auto object-contain" style={{ height: size, width: 'auto' }} />
    </span>
  );
}

export function BrandLogo({ compact = false, subtitle = 'Clínica psicológica', className }: { compact?: boolean; subtitle?: string; className?: string }) {
  return (
    <span className={cn('flex items-center gap-3', className)}>
      <BrandMark size={compact ? 34 : 42} />
      <span className="min-w-0 leading-tight">
        <span className="block font-display text-[0.95rem] font-medium tracking-tight text-foreground">Visão Sistêmica</span>
        <span className="block text-xs text-muted">{subtitle}</span>
      </span>
    </span>
  );
}

export function BrandLockup({ height = 112, className }: { height?: number; className?: string }) {
  return <Image src={LOGO} alt="Visão Sistêmica — Clínica Psicológica" width={Math.round(height * 0.814)} height={height} priority className={cn('h-auto w-auto', className)} style={{ height, width: 'auto' }} />;
}
