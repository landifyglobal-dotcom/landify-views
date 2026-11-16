import { AdminNearbyPlacesPanel } from '@/components/admin/AdminNearbyPlacesPanel';
import {
  getAdminNearbyPlaces,
  getAdminPlaceCategories,
} from '@/app/actions/admin-nearby-places.actions';

type SearchParams = {
  tab?: string;
  page?: string;
  categoryId?: string;
  q?: string;
};

export default async function AdminNearbyPlacesPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const tab =
    searchParams?.tab === 'places'
      ? 'places'
      : searchParams?.tab === 'import'
        ? 'import'
        : 'categories';
  const page = Math.max(1, Number(searchParams?.page || 1) || 1);
  const categoryIdRaw = Number(searchParams?.categoryId || 0);
  const categoryId =
    Number.isFinite(categoryIdRaw) && categoryIdRaw > 0 ? categoryIdRaw : undefined;
  const q = String(searchParams?.q ?? '').trim();

  const [categories, places] = await Promise.all([
    getAdminPlaceCategories(),
    getAdminNearbyPlaces({
      page,
      limit: 20,
      categoryId,
      ...(q ? { q } : {}),
    }),
  ]);

  return (
    <AdminNearbyPlacesPanel
      tab={tab}
      categories={categories}
      places={places}
      filters={{ q, categoryId: categoryId ?? null, page }}
    />
  );
}
