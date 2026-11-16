import {
  getAdminNotificationsAction,
  getAdminReviewCountsAction,
  getMyNotificationsAction,
} from '@/app/actions/notifications.actions';
import { AdminReviewQueue } from '@/components/admin/AdminReviewQueue';
import { NotificationsListPanel } from '@/components/notifications/NotificationsListPanel';
import { EmailNotificationSettings } from '@/components/dashboard/EmailNotificationSettings';
import { getEmailNotificationPrefsAction } from '@/app/actions/notification-preferences.actions';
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

  const [profile, emailPrefs, reviewCounts] = await Promise.all([
    getMyProfile(),
    getEmailNotificationPrefsAction(),
    getAdminReviewCountsAction(),
  ]);

  return (
    <div className="space-y-4">
      <AdminReviewQueue counts={reviewCounts} />
      <EmailNotificationSettings
        initial={emailPrefs}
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
