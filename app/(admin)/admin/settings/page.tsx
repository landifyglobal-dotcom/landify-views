import { AdminSettingsPanel } from '@/components/admin/AdminSettingsPanel';
import { getAdminSystemSettings } from '@/app/actions/admin-system-settings.actions';

export default async function AdminSettingsPage() {
  const settings = await getAdminSystemSettings();
  return <AdminSettingsPanel settings={settings} />;
}
