import { getAdminPaymentMethodsAction } from '@/app/actions/admin-payment-methods.actions';
import { AdminPaymentMethodsPanel } from '@/components/admin/AdminPaymentMethodsPanel';

export default async function AdminPaymentMethodsPage() {
  const { items, forbidden, error } = await getAdminPaymentMethodsAction();
  return <AdminPaymentMethodsPanel items={items} forbidden={forbidden} loadError={error} />;
}
