import { AppLogo } from '@/components/layout/AppLogo';

type AuthShellProps = {
  children: React.ReactNode;
};

export function AuthShell({ children }: AuthShellProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-10 sm:px-6">
      <div className="mb-10 flex w-full max-w-[420px] justify-center px-2 sm:mb-12">
        <AppLogo variant="full" size="xl" className="justify-center" />
      </div>
      <div className="w-full max-w-md rounded-2xl border border-slate-100 bg-white p-8 shadow-lg shadow-slate-200/60">
        {children}
      </div>
    </main>
  );
}
