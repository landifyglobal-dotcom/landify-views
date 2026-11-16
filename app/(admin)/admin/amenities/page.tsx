import { AdminAmenitiesPanel } from '@/components/admin/AdminAmenitiesPanel';
import { getAmenityCatalogAction } from '@/app/actions/admin-amenities.actions';

export default async function AdminAmenitiesPage() {
  const catalog = await getAmenityCatalogAction();
  return <AdminAmenitiesPanel catalog={catalog} />;
}
