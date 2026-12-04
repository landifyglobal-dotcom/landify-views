import { nestFetch } from '@/lib/server/nest-fetch';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { getPublicAmenityCatalog } from '@/app/actions/admin-amenities.actions';
import { RoomListingDetail } from '@/components/listings/RoomListingDetail';
import { getPublicListing } from '@/app/actions/user-listings.actions';
import { getAccessToken } from '@/lib/cookies';
import { maskContactPhone } from '@/lib/contact-phone';
import { buildListingPublicPath } from '@/lib/listing-slug';
import { prefetchListingDetail } from '@/lib/listing-detail-prefetch';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  mapNestListingToSample,
  mapNestListingToUserListing,
  type NestListing,
} from '@/lib/nest-listings-map';

type PageProps = {
  params: { slug: string };
};

/** Legacy 1 segment: /tin-dang-tro/:id|code → redirect /slug/code */
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const listing = await getPublicListing(params.slug, { countView: false });
  if (!listing) {
    return { title: 'Không tìm thấy tin đăng | LANDIFI' };
  }
  return {
    title: `${listing.title} | LANDIFI`,
    description: `${listing.address} · ${listing.area} m² · ${listing.price.toLocaleString('vi-VN')}đ/tháng`,
  };
}

export default async function TinDangTroLegacySlugPage({ params }: PageProps) {
  const key = String(params.slug || '').trim();
  if (!key) notFound();

  const response = await nestFetch(
    `${getNestApiBaseUrl()}/listings/${encodeURIComponent(key)}?countView=1`,
    { cache: 'no-store' },
  );
  if (!response.ok) notFound();
  const raw = (await response.json()) as NestListing;
  const listing = mapNestListingToUserListing(raw);
  if (listing.status !== 'active') notFound();

  if (listing.code && (listing.slug || listing.title)) {
    redirect(
      buildListingPublicPath({
        slug: listing.slug,
        code: listing.code,
        title: listing.title,
        id: listing.id,
      }),
    );
  }

  const isLoggedIn = Boolean(getAccessToken());
  const sample = mapNestListingToSample(raw);
  const [prefetch, amenityCatalog] = await Promise.all([prefetchListingDetail(sample), getPublicAmenityCatalog()]);
  return (
    <RoomListingDetail
      listing={{
        ...sample,
        contactPhone: maskContactPhone(sample.contactPhone, isLoggedIn),
      }}
      isLoggedIn={isLoggedIn}
      prefetch={prefetch}
      amenityCatalog={amenityCatalog}
    />
  );
}
