import { cn } from '@/lib/cn';
import type { ReactNode } from 'react';

type AuthPageTitleProps = {
  children: ReactNode;
  className?: string;
};

export function AuthPageTitle({ children, className }: AuthPageTitleProps) {
  return (
    <h1 className={cn('text-2xl font-semibold tracking-tight text-slate-900', className)}>
      {children}
    </h1>
  );
}
