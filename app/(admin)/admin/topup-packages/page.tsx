import { getAdminTopupConfigAction } from '@/app/actions/admin-topup.actions';
import { AdminTopupConfigPanel } from '@/components/admin/AdminTopupConfigPanel';

export default async function AdminTopupPackagesPage() {
  const { packages, campaigns, forbidden, error } = await getAdminTopupConfigAction();
  return (
    <AdminTopupConfigPanel
      packages={packages}
      campaigns={campaigns}
      forbidden={forbidden}
      loadError={error}
    />
  );
}
