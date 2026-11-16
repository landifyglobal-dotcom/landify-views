import type { MyProfile } from '@/app/actions/profile.actions';
import type { MyListingEngagementStats } from '@/app/actions/user-listings.actions';
import { UserListingsAnalytics } from '@/components/dashboard/listings/UserListingsAnalytics';
import Link from 'next/link';

export function DashboardHome({
  profile,
  engagement = null,
  engagementError = null,
  engagementDays = 30,
  covers = {},
}: {
  profile: MyProfile | null;
  engagement?: MyListingEngagementStats | null;
  engagementError?: string | null;
  engagementDays?: number;
  covers?: Record<string, string | undefined>;
}) {
  const displayName = profile?.fullname || profile?.email || 'Người dùng';
  const hasPostedListings = (engagement?.summary.totalListings ?? 0) > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[var(--dash-fg,#0f172a)]">Dashboard</h1>
        <p className="mt-1 text-sm text-[var(--dash-muted,#64748b)]">
          Xin chào <span className="font-medium text-slate-800">{displayName}</span>
          {hasPostedListings
            ? ' — thống kê tin đăng của bạn.'
            : ' — đăng tin để xem thống kê lượt xem và xu hướng.'}
        </p>
      </div>

      {hasPostedListings ? (
        <UserListingsAnalytics
          stats={engagement}
          days={engagementDays}
          error={engagementError}
          dayLinkBase="/dashboard?days="
          covers={covers}
        />
      ) : (
        <div className="rounded-xl border border-slate-200/80 bg-white p-8 text-center shadow-sm">
          <p className="text-sm font-medium text-slate-700">Bạn chưa có tin đăng nào</p>
          <p className="mt-1 text-xs text-slate-500">
            Đăng tin phòng trọ để theo dõi lượt xem, lượt quan tâm và xu hướng trên dashboard.
          </p>
          <Link
            href="/dashboard/tin-dang?tab=dang-tin"
            className="mt-4 inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Đăng tin ngay
          </Link>
        </div>
      )}
    </div>
  );
}
