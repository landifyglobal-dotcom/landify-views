import { getAdminSepayTransactionsAction } from '@/app/actions/admin-topup.actions';
import { AdminSepayTransactionsPanel } from '@/components/admin/AdminSepayTransactionsPanel';

type SearchParams = { status?: string; page?: string };
const STATUSES = new Set(['UNMATCHED', 'MATCHED', '']);

export default async function AdminSepayTransactionsPage({ searchParams }: { searchParams?: SearchParams }) {
  const raw = searchParams?.status === undefined ? 'UNMATCHED' : String(searchParams.status).toUpperCase();
  const status = STATUSES.has(raw) ? raw : 'UNMATCHED';
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const result = await getAdminSepayTransactionsAction({ status: status || undefined, page });
  return (
    <AdminSepayTransactionsPanel
      items={result.items}
      pagination={result.pagination}
      status={status}
      forbidden={result.forbidden}
      loadError={result.error}
    />
  );
}
