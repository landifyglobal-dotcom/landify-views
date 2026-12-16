import type { Metadata } from 'next';
import { Suspense } from 'react';
import { RoomListingsMap } from '@/components/maps/RoomListingsMap';
import { getAmenityFilterGroupsForPublic } from '@/app/actions/admin-amenities.actions';
import { resolvePosterByKey } from '@/app/actions/poster.actions';
import { getMyProfile } from '@/app/actions/profile.actions';
import {
  getPublicListingsByUser,
  getPublicListingsForMap,
} from '@/app/actions/user-listings.actions';
import { getPublicNearbyPlacesForMap } from '@/app/actions/nearby-places.actions';
import { getAccessToken } from '@/lib/cookies';
import { userListingToMapSample } from '@/lib/map-listing-sample';
import { buildPosterPublicPath } from '@/lib/poster-public-path';

export const metadata: Metadata = {
  title: 'Bản đồ phòng trọ Cần Thơ | LANDIFI',
  description:
    'Xem vị trí tin đăng phòng trọ tại Cần Thơ trên bản đồ Mapbox — lọc khu vực, giá và tiện nghi nổi bật.',
};

function MapsFallback() {
  return (
    <div className="flex min-h-[100svh] items-center justify-center bg-[#f4f8f6] text-sm font-medium text-slate-600">
      Đang tải bản đồ…
    </div>
  );
}

async function getMapAccount() {
  const profile = await getMyProfile();
  if (!profile) return null;
  const role = String(profile.role || '').trim().toUpperCase();
  return {
    name: profile.fullname?.trim() || profile.email,
    email: profile.email,
    avatarUrl: profile.avatarUrl?.trim() || null,
    isAdmin: role === 'ADMIN' || role === 'MANAGER',
  };
}

async function MapsWithListings({ posterKey }: { posterKey?: string }) {
  const isLoggedIn = Boolean(getAccessToken());

  if (posterKey) {
    const resolvedPoster = await resolvePosterByKey(posterKey);
    if (!resolvedPoster) {
      return (
        <div className="flex min-h-[100svh] flex-col items-center justify-center bg-[#f4f8f6] px-4 text-center">
          <p className="font-display text-lg font-bold text-slate-800">Không tìm thấy người đăng</p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Mã <span className="font-mono font-semibold">{posterKey}</span> không hợp lệ hoặc đã bị ẩn.
          </p>
          <a
            href="/maps"
            className="mt-4 inline-flex rounded-xl bg-[#115E59] px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Xem bản đồ đầy đủ
          </a>
        </div>
      );
    }

    const [{ items }, utilities, amenityFilters, account] = await Promise.all([
      getPublicListingsByUser(resolvedPoster.accountId, { limit: 100 }),
      getPublicNearbyPlacesForMap({ maxItems: 2000 }),
      getAmenityFilterGroupsForPublic(),
      getMapAccount(),
    ]);
    const listings = items.map((item) => userListingToMapSample(item, isLoggedIn));
    const first = items[0];
    const posterName =
      resolvedPoster.fullname?.trim() ||
      first?.contactName?.trim() ||
      `Người đăng #${resolvedPoster.accountId}`;

    return (
      <RoomListingsMap
        listings={listings}
        utilities={utilities}
        isLoggedIn={isLoggedIn}
        account={account}
        amenityFilterGroups={amenityFilters.groups}
        specialAmenityLabels={amenityFilters.specialLabels}
        posterScope={{
          name: posterName,
          publicCode: resolvedPoster.publicCode,
          listHref: buildPosterPublicPath({
            publicCode: resolvedPoster.publicCode,
            accountId: resolvedPoster.accountId,
          }),
        }}
      />
    );
  }

  const [allListings, utilities, amenityFilters, account] = await Promise.all([
    getPublicListingsForMap({ maxItems: 2000 }),
    getPublicNearbyPlacesForMap({ maxItems: 2000 }),
    getAmenityFilterGroupsForPublic(),
    getMapAccount(),
  ]);

  return (
    <RoomListingsMap
      listings={allListings.map((item) => userListingToMapSample(item, isLoggedIn))}
      utilities={utilities}
      isLoggedIn={isLoggedIn}
      account={account}
      amenityFilterGroups={amenityFilters.groups}
      specialAmenityLabels={amenityFilters.specialLabels}
    />
  );
}

export default function MapsPage({
  searchParams,
}: {
  searchParams?: { poster?: string };
}) {
  const posterKey = String(searchParams?.poster || '').trim();

  return (
    <Suspense fallback={<MapsFallback />} key={posterKey || 'all'}>
      <MapsWithListings posterKey={posterKey || undefined} />
    </Suspense>
  );
}
