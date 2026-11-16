import { cn } from '@/lib/cn';
import * as React from 'react';

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label className={cn('block text-sm font-medium text-slate-700', className)} {...props} />
  );
}
