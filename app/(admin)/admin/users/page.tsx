import { AdminUsersManagement } from '@/components/admin/AdminUsersManagement';
import { parseAdminUsersSearchParams } from '@/lib/admin-users-query';
import { fetchAdminUsersList } from './fetch-admin-users';

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const query = parseAdminUsersSearchParams(searchParams);
  const result = await fetchAdminUsersList(query);

  if (!result.ok) {
    return (
      <section className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
        <p className="font-medium">Không tải được danh sách</p>
        <p className="mt-1 text-sm">{result.error}</p>
      </section>
    );
  }

  return <AdminUsersManagement data={result.data} query={query} />;
}
