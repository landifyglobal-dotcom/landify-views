import { getMyNotificationsAction } from '@/app/actions/notifications.actions';
import { NotificationsListPanel } from '@/components/notifications/NotificationsListPanel';

type SearchParams = {
  status?: string;
  page?: string;
};

export default async function DashboardNotificationsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const statusRaw = String(searchParams?.status || 'all');
  const filter =
    statusRaw === 'unread' || statusRaw === 'read' ? statusRaw : 'all';
  const page = Math.max(1, Number(searchParams?.page) || 1);

  const data = await getMyNotificationsAction({
    page,
    limit: 40,
    isRead: filter === 'unread' ? false : filter === 'read' ? true : null,
  });

  return (
    <NotificationsListPanel
      items={data.items}
      total={data.total}
      error={data.error}
      mode="user"
      filter={filter}
      basePath="/dashboard/notifications"
    />
  );
}
