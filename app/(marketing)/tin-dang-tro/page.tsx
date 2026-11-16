import type { Metadata } from 'next';
import { RoomListingsBrowse } from '@/components/listings/RoomListingsBrowse';
import { getAmenityFilterGroupsForPublic } from '@/app/actions/admin-amenities.actions';
import { getPublicListings } from '@/app/actions/user-listings.actions';
import { getAccessToken } from '@/lib/cookies';

export const metadata: Metadata = {
  title: 'Tin đăng trọ Cần Thơ | LANDIFI',
  description:
    'Danh sách tin đăng phòng trọ tại Cần Thơ: tìm kiếm theo từ khóa, lọc giá, diện tích, loại phòng, khu vực và tiện nghi.',
};

export default async function TinDangTroPage() {
  const [listings, amenityFilters] = await Promise.all([
    getPublicListings({ limit: 100 }),
    getAmenityFilterGroupsForPublic(),
  ]);
  const isLoggedIn = Boolean(getAccessToken());
  const samples = listings.map((item) => {
    const {
      ownerAccountId: _o,
      status: _s,
      createdAt: _c,
      updatedAt: _u,
      coverImage: _ci,
      imageItems: _ii,
      reviewLinks: _rl,
      isNewlyBuilt: _nb,
      mapPriority: _mp,
      street: _st,
      houseNumber: _hn,
      ...sample
    } = item;
    return sample;
  });

  return (
    <RoomListingsBrowse
      listings={samples}
      isLoggedIn={isLoggedIn}
      amenityFilterGroups={amenityFilters.groups}
      specialAmenityLabels={amenityFilters.specialLabels}
    />
  );
}
