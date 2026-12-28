'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PrintButton({ children }: { children: React.ReactNode }) {
  return <Button type="button" onClick={() => window.print()}><Printer />{children}</Button>;
}
