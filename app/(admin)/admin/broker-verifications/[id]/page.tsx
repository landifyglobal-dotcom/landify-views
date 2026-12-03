import { getAdminBrokerVerificationAction } from '@/app/actions/broker-verification.actions';
import { AdminBrokerVerificationDetail } from '@/components/admin/AdminBrokerVerificationDetail';
import { NotificationBanner } from '@/components/ui/NotificationToast';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

export default async function AdminBrokerVerificationDetailPage({ params }: { params: { id: string } }) {
  const id = Math.trunc(Number(params.id));
  const { item, error } = id > 0 ? await getAdminBrokerVerificationAction(id) : { item: null, error: 'Mã hồ sơ không hợp lệ.' };
  return (
    <div className="space-y-4">
      <Link href="/admin/broker-verifications" className="text-sm font-semibold text-teal-700 hover:underline">
        ← Danh sách hồ sơ
      </Link>
      {item ? <AdminBrokerVerificationDetail item={item} /> : <NotificationBanner tone="error" message={error} />}
    </div>
  );
}
