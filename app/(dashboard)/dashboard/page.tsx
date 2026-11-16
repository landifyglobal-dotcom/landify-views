import { DashboardHome } from '@/components/dashboard/DashboardHome';
import { getMyProfile } from '@/app/actions/profile.actions';
import { getMyListingEngagementStatsAction, getMyUserListings } from '@/app/actions/user-listings.actions';

const ANALYTICS_DAY_OPTIONS = [7, 14, 30, 90];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams?: { days?: string };
}) {
  const profile = await getMyProfile();

  const daysRaw = Number(searchParams?.days) || 30;
  const analyticsDays = ANALYTICS_DAY_OPTIONS.includes(daysRaw) ? daysRaw : 30;

  const [engagement, myListings] = await Promise.all([
    getMyListingEngagementStatsAction(analyticsDays),
    getMyUserListings(),
  ]);
  // Ảnh đại diện cho "Tin được xem nhiều nhất"
  const covers = Object.fromEntries(myListings.map((l) => [String(l.id), l.coverImage || l.images[0]]));

  return (
    <DashboardHome
      profile={profile}
      engagement={engagement.stats}
      engagementError={engagement.error}
      engagementDays={analyticsDays}
      covers={covers}
    />
  );
}
