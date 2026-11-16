import { cn } from '@/lib/cn';
import * as React from 'react';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, type = 'text', ...props },
  ref,
) {
  return (
    <input
      type={type}
      className={cn(
        'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-slate-900 shadow-sm outline-none transition',
        'placeholder:text-slate-400',
        'focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20',
        'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60',
        'read-only:bg-slate-50 read-only:text-slate-600',
        className,
      )}
      ref={ref}
      {...props}
    />
  );
});
