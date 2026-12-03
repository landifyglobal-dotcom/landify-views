import {
  getAdminNotificationsAction,
  getAdminReviewCountsAction,
  getMyNotificationsAction,
} from '@/app/actions/notifications.actions';
import { AdminReviewQueue } from '@/components/admin/AdminReviewQueue';
import { AdminBroadcastPanel } from '@/components/admin/AdminBroadcastPanel';
import { NotificationsListPanel } from '@/components/notifications/NotificationsListPanel';
import { NotificationPreferencesPanel } from '@/components/dashboard/NotificationPreferencesPanel';
import { getNotificationSettingsAction } from '@/app/actions/notification-preferences.actions';
import { getMyProfile } from '@/app/actions/profile.actions';

type SearchParams = {
  status?: string;
  scope?: string;
  page?: string;
};

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const statusRaw = String(searchParams?.status || 'all');
  const filter =
    statusRaw === 'unread' || statusRaw === 'read' ? statusRaw : 'all';
  const scope = searchParams?.scope === 'all' ? 'all' : 'mine';
  const page = Math.max(1, Number(searchParams?.page) || 1);

  const query = {
    page,
    limit: 40,
    isRead: filter === 'unread' ? false : filter === 'read' ? true : null,
  };
  const data =
    scope === 'all'
      ? await getAdminNotificationsAction(query)
      : await getMyNotificationsAction(query);

  const [profile, notificationSettings, reviewCounts] = await Promise.all([
    getMyProfile(),
    getNotificationSettingsAction(),
    getAdminReviewCountsAction(),
  ]);

  return (
    <div className="space-y-4">
      <AdminReviewQueue counts={reviewCounts} />
      {/* Gửi toàn hệ thống — chỉ ADMIN (API cũng chặn vai trò khác) */}
      {String(profile?.role || '').toUpperCase() === 'ADMIN' ? <AdminBroadcastPanel /> : null}
      <NotificationPreferencesPanel
        initial={notificationSettings}
        email={profile?.email}
        isEmailVerified={profile?.isEmailVerified ?? true}
        isStaff
      />
      <NotificationsListPanel
        items={data.items}
        total={data.total}
        error={data.error}
        mode="admin"
        scope={scope}
        filter={filter}
        basePath="/admin/notifications"
      />
    </div>
  );
}
