import { AdminListingUsersPanel } from '@/components/admin/AdminListingUsersPanel';
import { getAdminListingPostersAction } from '@/app/actions/admin-listings.actions';

export default async function AdminListingUsersPage() {
  const data = await getAdminListingPostersAction();
  return <AdminListingUsersPanel items={data.items} error={data.error} />;
}
