import { AdminRoadNamesPanel } from '@/components/admin/AdminRoadNamesPanel';
import { getAdminRoadNames } from '@/app/actions/admin-road-names.actions';

type SearchParams = {
  page?: string;
  q?: string;
  wardId?: string;
  status?: string;
};

export default async function AdminRoadNamesPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const page = Math.max(1, Number(searchParams?.page || 1) || 1);
  const q = String(searchParams?.q ?? '').trim();
  const wardId = String(searchParams?.wardId ?? '').trim();
  const statusRaw = String(searchParams?.status ?? 'active').trim().toLowerCase();
  const status =
    statusRaw === 'inactive' || statusRaw === 'all' || statusRaw === 'active'
      ? statusRaw
      : 'active';

  const roads = await getAdminRoadNames({
    page,
    limit: 20,
    ...(q ? { q } : {}),
    ...(wardId ? { wardId } : {}),
    status,
  });

  return (
    <AdminRoadNamesPanel
      roads={roads}
      filters={{ q, wardId, status, page }}
    />
  );
}
