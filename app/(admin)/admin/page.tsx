import { AdminDashboardHome } from '@/components/admin/AdminDashboardHome';
import { getAdminListingEngagementStatsAction } from '@/app/actions/admin-listings.actions';
import { fetchAdminDashboardData } from './fetch-admin-dashboard';

export default async function AdminPage() {
  const [data, engagement] = await Promise.all([
    fetchAdminDashboardData(),
    getAdminListingEngagementStatsAction(30),
  ]);

  if (!data) {
    return (
      <section className="rounded-xl border border-red-200 bg-red-50 p-6 text-red-800">
        <p className="font-medium">Không tải được dữ liệu dashboard admin.</p>
      </section>
    );
  }

  return (
    <AdminDashboardHome
      data={data}
      engagementStats={engagement.stats}
      engagementError={engagement.error}
    />
  );
}
