import { acceptOrganizationInvitationByToken } from '@/app/actions/organization.actions';
import Link from 'next/link';

export default async function AcceptOrganizationInvitationPage({
  searchParams,
}: {
  searchParams?: { token?: string };
}) {
  const token = searchParams?.token ?? '';
  const result = await acceptOrganizationInvitationByToken(token);

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-4 py-10">
      <section className="w-full rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">Xác nhận lời mời tổ chức</h1>
        <p className={`mt-3 text-sm ${result.ok ? 'text-emerald-700' : 'text-red-600'}`}>
          {result.message}
        </p>

        <div className="mt-5 flex gap-2">
          <Link
            href="/login"
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
          >
            Đi đến đăng nhập
          </Link>
          <Link
            href="/dashboard/organization-management"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            Về quản lý tổ chức
          </Link>
        </div>
      </section>
    </main>
  );
}
