import type { ReactNode } from 'react';
import { AuthBrandPanel } from '@/components/auth/layout/AuthBrandPanel';
import { AppLogo } from '@/components/layout/AppLogo';

/** Thêm pl-* tuỳ ô có icon hay không */
export const authInputClass =
  'login-light-input w-full rounded-[10px] border border-slate-300 bg-white py-[11px] pr-3.5 text-base text-slate-900 caret-teal-700 transition outline-none placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-100 sm:text-sm';
export const authLabelClass = 'text-[13px] font-medium text-slate-700';
export const authSubmitClass =
  'w-full rounded-[10px] bg-teal-700 py-3 text-[15px] font-semibold text-white transition outline-none hover:bg-teal-800 focus-visible:ring-2 focus-visible:ring-teal-300 focus-visible:ring-offset-2 active:bg-[#115E59] disabled:cursor-not-allowed disabled:opacity-70';

export function AuthSplitDivider() {
  return (
    <div className="my-5 flex items-center gap-3">
      <div className="h-px flex-1 bg-slate-200" />
      <span className="text-xs text-slate-500">hoặc</span>
      <div className="h-px flex-1 bg-slate-200" />
    </div>
  );
}

/** Khung đăng nhập / đăng ký: cột thương hiệu + cột form, nền sáng */
export function AuthSplitShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F0FDFA] px-2 py-6 font-sans sm:px-4 text-slate-700 sm:py-8">
      <div className="grid w-full max-w-[28rem] grid-cols-[minmax(0,1fr)] overflow-hidden rounded-3xl border border-teal-100 bg-white shadow-[0_18px_50px_rgba(15,118,110,0.14)] lg:max-w-[60rem] lg:grid-cols-[minmax(0,1fr)_28rem]">
        <AuthBrandPanel />

        <section className="px-5 py-8 sm:px-10 sm:py-9">
          <div className="mb-6 lg:hidden">
            <AppLogo variant="full" size="lg" />
          </div>

          <h1 className="font-display text-[1.625rem] leading-tight font-bold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1 mb-6 text-sm leading-snug text-slate-500">{subtitle}</p>

          {children}
        </section>
      </div>
    </main>
  );
}
