import {
  getAdminListingEngagementStatsAction,
} from '@/app/actions/admin-listings.actions';
import { AdminListingEngagementPanel } from '@/components/admin/AdminListingEngagementPanel';
import Link from 'next/link';

const DAY_OPTIONS = [7, 14, 30, 90, 180];

export default async function AdminListingStatsPage({
  searchParams,
}: {
  searchParams?: { days?: string };
}) {
  const daysRaw = Number(searchParams?.days) || 30;
  const days = DAY_OPTIONS.includes(daysRaw) ? daysRaw : 30;
  const result = await getAdminListingEngagementStatsAction(days);

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Thống kê tin đăng
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Lượt xem và lượt quan tâm theo loại phòng, khoảng giá, diện tích, khu vực.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            ← Dashboard
          </Link>
          <form method="get" action="/admin/listing-stats" className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600">
              Khoảng thời gian
              <select
                name="days"
                defaultValue={String(days)}
                className="ml-2 h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm outline-none focus:border-teal-600"
              >
                {DAY_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d} ngày
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="h-9 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Áp dụng
            </button>
          </form>
        </div>
      </header>

      {result.error ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {result.error}
        </p>
      ) : null}

      <AdminListingEngagementPanel stats={result.stats} variant="full" />

      <div className="flex flex-wrap gap-2 text-sm">
        <Link
          href="/admin/listings"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50"
        >
          Tất cả tin đăng
        </Link>
        <Link
          href="/admin/listing-users"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 hover:bg-slate-50"
        >
          User đăng tin
        </Link>
      </div>
    </section>
  );
}
