import { AdminReportsPanel } from '@/components/admin/AdminReportsPanel';
import { getAdminReportsAction } from '@/app/actions/admin-listings.actions';

type SearchParams = {
  status?: string;
  listingId?: string;
  page?: string;
  limit?: string;
};

const STATUSES = new Set([
  'pending',
  'resolved',
  'dismissed',
  'rejected',
  'cancelled',
]);

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const statusRaw = String(searchParams?.status ?? 'pending').trim().toLowerCase();
  const status = statusRaw === 'all' ? '' : STATUSES.has(statusRaw) ? statusRaw : 'pending';
  const listingId = String(searchParams?.listingId ?? '').trim();
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const limitRaw = Number(searchParams?.limit) || 20;
  const limit = [10, 20, 30, 50].includes(limitRaw) ? limitRaw : 20;

  const data = await getAdminReportsAction({
    page,
    limit,
    status: status || undefined,
    listingId: listingId || undefined,
  });

  return (
    <AdminReportsPanel
      items={data.items}
      total={data.total}
      page={data.page}
      limit={data.limit}
      totalPages={data.totalPages}
      filters={{ status, listingId }}
      error={data.error}
    />
  );
}
