import { getCadastralServiceStatusAction } from '@/app/actions/admin-planning.actions';
import { AdminCadastralPanel } from '@/components/admin/AdminCadastralPanel';

export const dynamic = 'force-dynamic';

export default async function AdminCadastralPage() {
  const status = await getCadastralServiceStatusAction();
  return <AdminCadastralPanel status={status} />;
}
