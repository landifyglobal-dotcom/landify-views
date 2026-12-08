import { CreateListingForm } from '@/components/dashboard/listings/CreateListingForm';
import {
  getAmenityGroupsForListingForm,
  getRentalConditionsForListingForm,
  getSpecialAmenitiesForListingForm,
} from '@/app/actions/admin-amenities.actions';
import { getRoomTypesForListingForm } from '@/app/actions/admin-room-types.actions';
import { getMyUserListing } from '@/app/actions/user-listings.actions';
import { getMyProfile } from '@/app/actions/profile.actions';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

export default async function EditUserListingPage({ params }: { params: { id: string } }) {
  const profile = await getMyProfile();
  if (!profile) redirect('/login');

  const [listing, amenityGroups, specialAmenities, rentalConditions, roomTypeOptions] =
    await Promise.all([
      getMyUserListing(params.id),
      getAmenityGroupsForListingForm(),
      getSpecialAmenitiesForListingForm(),
      getRentalConditionsForListingForm(),
      getRoomTypesForListingForm(),
    ]);
  if (!listing) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={`/dashboard/tin-dang/${listing.id}`}
            className="text-sm font-medium text-teal-700 hover:underline"
          >
            ← Chi tiết tin
          </Link>
          <h1 className="mt-1 text-xl font-semibold text-slate-900">Chỉnh sửa tin đăng</h1>
          <p className="text-sm text-slate-600">{listing.title}</p>
        </div>
      </div>
      <CreateListingForm
        initialListing={listing}
        defaultContactName={listing.contactName}
        defaultContactPhone={listing.contactPhone}
        amenityGroups={amenityGroups}
        specialAmenities={specialAmenities}
        rentalConditions={rentalConditions}
        roomTypeOptions={roomTypeOptions}
        needsPosterRoleSelection={Boolean(profile.needsPosterRoleSelection)}
        lockedPosterRole={profile.posterRole ?? null}
        brokerLevel={profile.brokerLevel ?? 0}
      />
    </div>
  );
}
