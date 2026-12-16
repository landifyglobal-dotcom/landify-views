import { getMyProfile } from '@/app/actions/profile.actions';
import { AdminBroadcastManager } from '@/components/admin/AdminBroadcastManager';
import { NotificationBanner } from '@/components/ui/NotificationToast';

export const dynamic = 'force-dynamic';

/** Quản lý thông báo hệ thống — chỉ ADMIN (API cũng chặn vai trò khác) */
export default async function AdminBroadcastsPage() {
  const profile = await getMyProfile();
  if (String(profile?.role || '').toUpperCase() !== 'ADMIN') {
    return <NotificationBanner tone="error" message="Chỉ tài khoản ADMIN được quản lý thông báo hệ thống." />;
  }
  return <AdminBroadcastManager />;
}
