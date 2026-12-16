import {
  getAdminNotificationsAction,
  getAdminReviewCountsAction,
  getMyNotificationsAction,
} from '@/app/actions/notifications.actions';
import { NOTIFICATIONS_PAGE_SIZE } from '@/lib/notification-paging';
import { redirect } from 'next/navigation';
import { AdminReviewQueue } from '@/components/admin/AdminReviewQueue';
import { NotificationsListPanel } from '@/components/notifications/NotificationsListPanel';
import { PushNotificationSettings } from '@/components/notifications/PushNotificationSettings';
import { NotificationPreferences } from '@/components/dashboard/NotificationPreferences';
import { getNotificationPrefsAction } from '@/app/actions/notification-preferences.actions';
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
    limit: NOTIFICATIONS_PAGE_SIZE,
    isRead: filter === 'unread' ? false : filter === 'read' ? true : null,
  };
  const data =
    scope === 'all'
      ? await getAdminNotificationsAction(query)
      : await getMyNotificationsAction(query);

  // Trang vượt quá số trang hiện có → về trang cuối
  const lastPage = Math.max(1, Math.ceil(data.total / NOTIFICATIONS_PAGE_SIZE));
  if (page > lastPage && !data.error) {
    const qs = new URLSearchParams();
    if (scope === 'all') qs.set('scope', 'all');
    if (filter !== 'all') qs.set('status', filter);
    if (lastPage > 1) qs.set('page', String(lastPage));
    redirect(`/admin/notifications${qs.size ? `?${qs}` : ''}`);
  }

  const [profile, notificationPrefs, reviewCounts] = await Promise.all([
    getMyProfile(),
    getNotificationPrefsAction(),
    getAdminReviewCountsAction(),
  ]);

  return (
    <div className="space-y-4">
      <AdminReviewQueue counts={reviewCounts} />
      {/* Admin không vào được /dashboard/settings → bật thông báo đẩy ngay tại đây */}
      <PushNotificationSettings />
      <NotificationPreferences
        initial={notificationPrefs}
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
        page={page}
        basePath="/admin/notifications"
      />
    </div>
  );
}
