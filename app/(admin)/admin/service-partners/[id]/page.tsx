import {
  getAdminServicePartnerAction,
  getServiceCategoriesAction,
} from '@/app/actions/service-partners.actions';
import { AdminServicePartnerDetail } from '@/components/admin/AdminServicePartnerDetail';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function AdminServicePartnerDetailPage({ params }: { params: { id: string } }) {
  const id = Math.trunc(Number(params.id));
  const [{ item, error }, categories] = await Promise.all([
    id > 0 ? getAdminServicePartnerAction(id) : Promise.resolve({ item: null, error: 'Mã hồ sơ không hợp lệ.' }),
    getServiceCategoriesAction(),
  ]);
  return (
    <div className="space-y-4">
      <Link href="/admin/service-partners" className="text-sm font-semibold text-teal-700 hover:underline">
        ← Danh sách đối tác
      </Link>
      {item ? (
        <AdminServicePartnerDetail item={item} categories={categories} />
      ) : (
        <NotificationBanner tone="error" message={error} />
      )}
    </div>
  );
}
