import { AdminListingsPanel } from '@/components/admin/AdminListingsPanel';
import {
  getAdminListingsAction,
  getAdminListingTodayStatsAction,
} from '@/app/actions/admin-listings.actions';
import { getAdminUserDetailAction } from '@/app/actions/admin-users.actions';

type SearchParams = {
  status?: string;
  userId?: string;
  accountId?: string;
  q?: string;
  page?: string;
  limit?: string;
  sort?: string;
  validity?: string;
};

const SORTS = new Set(['admin', 'newest', 'oldest', 'expires_asc', 'expires_desc']);
const VALIDITIES = new Set(['valid', 'expired', 'all']);

export default async function AdminUserListingsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const status = String(searchParams?.status ?? '').trim();
  const accountIdRaw = String(
    searchParams?.accountId ?? searchParams?.userId ?? '',
  ).trim();
  const search = String(searchParams?.q ?? '').trim();
  const page = Math.max(1, Number(searchParams?.page) || 1);
  const limitRaw = Number(searchParams?.limit) || 10;
  const limit = [10, 20, 30, 50].includes(limitRaw) ? limitRaw : 10;
  const sortRaw = String(searchParams?.sort ?? 'newest').trim();
  const sort = (SORTS.has(sortRaw) ? sortRaw : 'newest') as
    | 'admin'
    | 'newest'
    | 'oldest'
    | 'expires_asc'
    | 'expires_desc';
  const validityRaw = String(searchParams?.validity ?? 'all').trim();
  const validity = (VALIDITIES.has(validityRaw) ? validityRaw : 'all') as
    | 'valid'
    | 'expired'
    | 'all';
  const accountId = Number(accountIdRaw);

  const [data, todayStatsResult, selectedAccountResult] = await Promise.all([
    getAdminListingsAction({
      page,
      limit,
      status: status || undefined,
      userId: Number.isFinite(accountId) && accountId > 0 ? accountId : undefined,
      search: search || undefined,
      sort,
      validity,
      source: 'user',
    }),
    getAdminListingTodayStatsAction('user'),
    Number.isFinite(accountId) && accountId > 0
      ? getAdminUserDetailAction(accountId)
      : Promise.resolve(null),
  ]);

  const selectedAccount =
    selectedAccountResult && selectedAccountResult.ok
      ? {
          id: selectedAccountResult.data.id,
          fullname: selectedAccountResult.data.fullname,
          phone: selectedAccountResult.data.phone || '',
        }
      : null;

  return (
    <AdminListingsPanel
      listingSource="user"
      basePath="/admin/listings"
      items={data.items}
      total={data.total}
      page={data.page}
      limit={data.limit}
      totalPages={data.totalPages}
      error={data.error || todayStatsResult.error}
      todayStats={todayStatsResult.stats}
      selectedAccount={selectedAccount}
      filters={{
        status,
        accountId: accountIdRaw,
        search,
        sort,
        validity,
        limit,
      }}
    />
  );
}
