import { AdminListingsPanel } from '@/components/admin/AdminListingsPanel';
import {
  getAdminListingsAction,
  getAdminListingTodayStatsAction,
} from '@/app/actions/admin-listings.actions';
import { SCRAPED_LISTINGS_ENABLED } from '@/lib/admin-features';
import { isScrapeSiteValue } from '@/lib/scrape-sites';
import { notFound } from 'next/navigation';

type SearchParams = {
  status?: string;
  scrapeSite?: string;
  q?: string;
  page?: string;
  limit?: string;
  postedSort?: string;
  priceSort?: string;
};

const POSTED_SORTS = new Set(['newest', 'oldest']);
const PRICE_SORTS = new Set(['price_asc', 'price_desc']);

/** Admin — luồng tin cào từ website ngoài (tách khỏi tin người dùng đăng). */
export default async function AdminScrapedListingsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  // Đang ẩn: xem lib/admin-features.ts
  if (!SCRAPED_LISTINGS_ENABLED) notFound();

  const status = String(searchParams?.status ?? '').trim();
  const scrapeSiteRaw = String(searchParams?.scrapeSite ?? '').trim().toLowerCase();
  const scrapeSite = isScrapeSiteValue(scrapeSiteRaw) ? scrapeSiteRaw : '';
  const search = String(searchParams?.q ?? '').trim();
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const limitRaw = Number(searchParams?.limit) || 10;
  const limit = [10, 20, 30, 50].includes(limitRaw) ? limitRaw : 10;

  const postedSortRaw = String(searchParams?.postedSort ?? 'newest').trim();
  const postedSort = POSTED_SORTS.has(postedSortRaw) ? postedSortRaw : 'newest';
  const priceSortRaw = String(searchParams?.priceSort ?? '').trim();
  const priceSort = PRICE_SORTS.has(priceSortRaw) ? priceSortRaw : '';

  const sort = (priceSort || postedSort) as
    | 'newest'
    | 'oldest'
    | 'price_asc'
    | 'price_desc';

  const [data, todayStatsResult] = await Promise.all([
    getAdminListingsAction({
      page,
      limit,
      status: status || undefined,
      search: search || undefined,
      sort,
      source: 'scraped',
      scrapeSite: scrapeSite || undefined,
    }),
    getAdminListingTodayStatsAction('scraped'),
  ]);

  return (
    <AdminListingsPanel
      listingSource="scraped"
      basePath="/admin/listings-scraped"
      items={data.items}
      total={data.total}
      page={data.page}
      limit={data.limit}
      totalPages={data.totalPages}
      error={data.error || todayStatsResult.error}
      todayStats={todayStatsResult.stats}
      filters={{
        status,
        accountId: '',
        scrapeSite,
        search,
        sort,
        postedSort,
        priceSort,
        validity: 'all',
        limit,
      }}
    />
  );
}
