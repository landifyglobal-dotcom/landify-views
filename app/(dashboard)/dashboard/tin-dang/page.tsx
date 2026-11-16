import { CreateListingForm } from '@/components/dashboard/listings/CreateListingForm';
import { UserListingsTable } from '@/components/dashboard/listings/UserListingsTable';
import {
  getAmenityGroupsForListingForm,
  getRentalConditionsForListingForm,
  getSpecialAmenitiesForListingForm,
} from '@/app/actions/admin-amenities.actions';
import { getRoomTypesForListingForm } from '@/app/actions/admin-room-types.actions';
import {
  getListingRenewalDaysAction,
  getMyUserListings,
} from '@/app/actions/user-listings.actions';
import { getMyProfile } from '@/app/actions/profile.actions';
import Link from 'next/link';
import { redirect } from 'next/navigation';

type SearchParams = { tab?: string };

export default async function UserListingsPage({ searchParams }: { searchParams?: SearchParams }) {
  const profile = await getMyProfile();
  if (!profile) redirect('/login');

  const tab = searchParams?.tab === 'dang-tin' ? 'dang-tin' : 'danh-sach';

  const [listings, renewalDays] =
    tab === 'danh-sach'
      ? await Promise.all([getMyUserListings(), getListingRenewalDaysAction()])
      : [[], 15];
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--dash-fg)]">Tin đăng của tôi</h1>
          <p className="mt-1 text-sm text-[var(--dash-muted)]">
            Quản lý danh sách tin và đăng tin phòng trọ mới trên bản đồ Cần Thơ.
          </p>
        </div>
        {tab === 'danh-sach' ? (
          <Link
            href="/dashboard/tin-dang?tab=dang-tin"
            className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
          >
            + Đăng tin
          </Link>
        ) : null}
      </div>

      <nav className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm">
        <Link
          href="/dashboard/tin-dang"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === 'danh-sach' ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Danh sách tin
        </Link>
        <Link
          href="/dashboard/tin-dang?tab=dang-tin"
          className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
            tab === 'dang-tin' ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-100'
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
        <UserListingsTable listings={listings} renewalDays={renewalDays} />
      )}
    </div>
  );
}
