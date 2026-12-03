import { getAdminServiceConfigAction } from '@/app/actions/service-partners.actions';
import { AdminServicePartnerConfig } from '@/components/admin/AdminServicePartnerConfig';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function AdminServicePartnerConfigPage() {
  const { categories, plans, error } = await getAdminServiceConfigAction();
  return (
    <div className="space-y-4">
      <Link href="/admin/service-partners" className="text-sm font-semibold text-teal-700 hover:underline">
        ← Đối tác dịch vụ
      </Link>
      <h1 className="text-xl font-semibold text-slate-900">Loại dịch vụ & gói duy trì đối tác</h1>
      <NotificationBanner tone="error" message={error} />
      {!error ? <AdminServicePartnerConfig categories={categories} plans={plans} /> : null}
    </div>
  );
}
