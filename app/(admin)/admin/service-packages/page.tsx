import { getAdminServicePackagesAction } from '@/app/actions/admin-billing.actions';
import { getAdminSystemSettings } from '@/app/actions/admin-system-settings.actions';
import { AdminServicePackagesPanel } from '@/components/admin/AdminServicePackagesPanel';

export default async function AdminServicePackagesPage() {
  const [{ items, forbidden, error }, settings] = await Promise.all([
    getAdminServicePackagesAction(),
    getAdminSystemSettings(),
  ]);
  return (
    <AdminServicePackagesPanel
      items={items}
      forbidden={forbidden}
      loadError={error}
      freeLandlord={Number(settings.package_free_listings_landlord ?? 1)}
      freeBroker={Number(settings.package_free_listings_broker ?? 0)}
      landVndRate={Number(settings.land_vnd_rate) > 0 ? Number(settings.land_vnd_rate) : 1000}
    />
  );
}
