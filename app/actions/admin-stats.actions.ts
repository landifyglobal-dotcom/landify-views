'use server';

import { nestJson } from '@/lib/server/nest-json';

export type StatsDay = { date: string; count: number };
export type StatsCount = { key: string; count: number };

/** Khớp GET /admin/stats/overview (main_service) */
export type AdminStatsOverview = {
  window: { days: number; from: string; to: string; end: string; prevFrom: string; custom?: boolean };
  newUsers: {
    total: number;
    previousTotal: number;
    emailVerified: number;
    allAccounts: number;
    byDay: StatsDay[];
    byPosterRole: StatsCount[];
    byAccountType: StatsCount[];
  };
  newListings: {
    total: number;
    previousTotal: number;
    byDay: StatsDay[];
    byStatus: StatsCount[];
    bySource: StatsCount[];
    byRoomType: StatsCount[];
  };
  interactions: {
    people: number;
    previousPeople: number;
    accounts: number;
    anonymous: number;
    events: number;
    previousEvents: number;
    byDay: Array<{ date: string; accounts: number; anonymous: number }>;
    byAction: Array<{ kind: string; events: number; people: number }>;
  };
};

/** Khoảng thống kê: "N ngày gần nhất" hoặc từ ngày – đến ngày (YYYY-MM-DD, giờ Việt Nam) */
export type StatsRangeQuery = { days: number } | { from: string; to: string };

export async function getAdminStatsOverviewAction(
  range: StatsRangeQuery,
): Promise<{ stats: AdminStatsOverview | null; error: string | null }> {
  const qs =
    'from' in range
      ? `from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}`
      : `days=${encodeURIComponent(String(range.days))}`;
  const res = await nestJson<AdminStatsOverview>(
    `/admin/stats/overview?${qs}`,
    { forbiddenMessage: 'Chỉ ADMIN / MANAGER được xem thống kê.' },
  );
  if (!res.ok) return { stats: null, error: res.error };
  return { stats: res.data, error: null };
}
