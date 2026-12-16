import { getMyNotificationsAction } from '@/app/actions/notifications.actions';
import { NOTIFICATIONS_PAGE_SIZE } from '@/lib/notification-paging';
import { redirect } from 'next/navigation';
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
    limit: NOTIFICATIONS_PAGE_SIZE,
    isRead: filter === 'unread' ? false : filter === 'read' ? true : null,
  });

  // Trang vượt quá số trang hiện có (vd. vừa đọc hết tin ở trang cuối của bộ lọc "Chưa đọc") → về trang cuối
  const lastPage = Math.max(1, Math.ceil(data.total / NOTIFICATIONS_PAGE_SIZE));
  if (page > lastPage && !data.error) {
    const qs = new URLSearchParams();
    if (filter !== 'all') qs.set('status', filter);
    if (lastPage > 1) qs.set('page', String(lastPage));
    redirect(`/dashboard/notifications${qs.size ? `?${qs}` : ''}`);
  }

  return (
    <NotificationsListPanel
      items={data.items}
      total={data.total}
      error={data.error}
      mode="user"
      filter={filter}
      page={page}
      basePath="/dashboard/notifications"
    />
  );
}
