import { CreateListingForm } from '@/components/dashboard/listings/CreateListingForm';
import { UserListingsTable } from '@/components/dashboard/listings/UserListingsTable';
import {
  getAmenityGroupsForListingForm,
  getRentalConditionsForListingForm,
  getSpecialAmenitiesForListingForm,
} from '@/app/actions/admin-amenities.actions';
import {
  getRoomTypeFilterOptions,
  getRoomTypesForListingForm,
} from '@/app/actions/admin-room-types.actions';
import {
  getListingRenewalDaysAction,
  getMyUserListingsPage,
  type MyListingsPage,
} from '@/app/actions/user-listings.actions';
import {
  MY_LISTING_PAGE_LIMITS,
  MY_LISTING_SORTS,
  MY_LISTING_VIEWS,
  type MyListingSort,
  type MyListingView,
} from '@/lib/my-listings-query';
import { UserListingsFilter } from '@/components/dashboard/listings/UserListingsFilter';
import {
  FilterToggleButton,
  UserListingsFilterProvider,
} from '@/components/dashboard/listings/UserListingsFilterContext';
import { ListPagination } from '@/components/ui/ListPagination';
import { getMyProfile } from '@/app/actions/profile.actions';
import Link from 'next/link';
import { redirect } from 'next/navigation';

type SearchParams = {
  tab?: string;
  page?: string;
  q?: string;
  view?: string;
  roomType?: string;
  sort?: string;
  limit?: string;
};

const EMPTY_PAGE: MyListingsPage = {
  items: [],
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
};

export default async function UserListingsPage({
  searchParams,
}: {
  searchParams?: SearchParams;
}) {
  const profile = await getMyProfile();
  if (!profile) redirect('/login');

  const tab = searchParams?.tab === 'dang-tin' ? 'dang-tin' : 'danh-sach';

  // Bộ lọc / phân trang của tab danh sách (nằm trên URL để chia sẻ, tải lại và nút Back vẫn đúng)
  const q = String(searchParams?.q ?? '')
    .trim()
    .slice(0, 100);
  const view = (MY_LISTING_VIEWS as readonly string[]).includes(
    String(searchParams?.view),
  )
    ? (searchParams?.view as MyListingView)
    : 'all';
  const sort = (MY_LISTING_SORTS as readonly string[]).includes(
    String(searchParams?.sort ?? ''),
  )
    ? (String(searchParams?.sort ?? '') as MyListingSort)
    : '';
  const roomTypeNum = Number(searchParams?.roomType);
  const roomTypeId =
    Number.isInteger(roomTypeNum) && roomTypeNum > 0 ? roomTypeNum : undefined;
  const limitNum = Number(searchParams?.limit);
  const limit = MY_LISTING_PAGE_LIMITS.includes(limitNum) ? limitNum : 10;
  const pageNum = Math.max(1, Math.trunc(Number(searchParams?.page)) || 1);

  const hrefFor = (n: number) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (view !== 'all') p.set('view', view);
    if (roomTypeId) p.set('roomType', String(roomTypeId));
    if (sort) p.set('sort', sort);
    if (limit !== 10) p.set('limit', String(limit));
    if (n > 1) p.set('page', String(n));
    const qs = p.toString();
    return qs ? `/dashboard/tin-dang?${qs}` : '/dashboard/tin-dang';
  };

  const [listingsPage, renewalDays, roomTypeFilterOptions] =
    tab === 'danh-sach'
      ? await Promise.all([
          getMyUserListingsPage({
            page: pageNum,
            limit,
            search: q,
            view,
            roomTypeId,
            sort,
          }),
          getListingRenewalDaysAction(),
          getRoomTypeFilterOptions(),
        ])
      : [EMPTY_PAGE, 15, []];
  if (tab === 'danh-sach' && pageNum > listingsPage.totalPages)
    redirect(hrefFor(listingsPage.totalPages));
  const filtered = q !== '' || view !== 'all' || roomTypeId !== undefined;
  const activeFilterCount = [
    q !== '',
    view !== 'all',
    roomTypeId !== undefined,
    sort !== '',
  ].filter(Boolean).length;
  const [amenityGroups, specialAmenities, rentalConditions, roomTypeOptions] =
    tab === 'dang-tin'
      ? await Promise.all([
          getAmenityGroupsForListingForm(),
          getSpecialAmenitiesForListingForm(),
          getRentalConditionsForListingForm(),
          getRoomTypesForListingForm(),
        ])
      : [[], [], { pairs: [], preferences: [] }, []];

  return (
    <UserListingsFilterProvider activeCount={activeFilterCount}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[var(--dash-fg)]">
              Tin đăng của tôi
            </h1>
            <p className="mt-1 text-sm text-[var(--dash-muted)]">
              Quản lý danh sách tin và đăng tin phòng trọ mới trên bản đồ Cần
              Thơ.
            </p>
          </div>
          {tab === 'danh-sach' ? (
            <div className="flex items-center gap-2">
              <Link
                href="/dashboard/tin-dang?tab=dang-tin"
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                + Đăng tin
              </Link>
              <FilterToggleButton />
            </div>
          ) : null}
        </div>

        <nav className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
          <Link
            href="/dashboard/tin-dang"
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === 'danh-sach'
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Danh sách tin
          </Link>
          <Link
            href="/dashboard/tin-dang?tab=dang-tin"
            className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
              tab === 'dang-tin'
                ? 'bg-teal-700 text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            Đăng tin mới
          </Link>
        </nav>

        {tab === 'dang-tin' ? (
          <CreateListingForm
            defaultContactName={profile.fullname}
            defaultContactPhone={profile.phone}
            amenityGroups={amenityGroups}
            specialAmenities={specialAmenities}
            rentalConditions={rentalConditions}
            roomTypeOptions={roomTypeOptions}
            needsPosterRoleSelection={Boolean(profile.needsPosterRoleSelection)}
            lockedPosterRole={profile.posterRole ?? null}
          />
        ) : (
          <div className="space-y-3">
            <UserListingsFilter
              // Đổi bộ lọc trên URL (Back / liên kết) thì dựng lại ô nhập theo giá trị mới
              key={`${q}|${view}|${roomTypeId ?? ''}|${sort}|${limit}`}
              values={{
                q,
                view,
                roomTypeId: roomTypeId ? String(roomTypeId) : '',
                sort,
                limit,
              }}
              roomTypes={roomTypeFilterOptions}
              total={listingsPage.total}
            />
            <UserListingsTable
              listings={listingsPage.items}
              renewalDays={renewalDays}
              filtered={filtered}
            />
            <ListPagination
              page={listingsPage.page}
              lastPage={listingsPage.totalPages}
              total={listingsPage.total}
              noun="tin đăng"
              hrefFor={hrefFor}
            />
          </div>
        )}
      </div>
    </UserListingsFilterProvider>
  );
}
