import * as React from 'react';
import { cn } from '@/lib/utils';

export const controlClass = 'w-full rounded-lg border border-line bg-surface text-sm text-foreground shadow-[inset_0_1px_0_hsl(var(--foreground)/0.03)] transition-[border-color,box-shadow] placeholder:text-muted/80 hover:border-line-strong focus:border-primary focus:outline-none focus:ring-[3px] focus:ring-primary/15 disabled:cursor-not-allowed disabled:bg-raised disabled:opacity-70 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/15';

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(controlClass, 'h-10 px-3', className)} />;
}

export function Textarea({ className, rows = 3, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={rows} {...props} className={cn(controlClass, 'min-h-20 resize-y px-3 py-2.5 leading-6', className)} />;
}
