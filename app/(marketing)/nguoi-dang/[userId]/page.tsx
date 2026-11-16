import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { PosterListingsView } from '@/components/listings/PosterListingsView';
import { getAmenityFilterGroupsForPublic } from '@/app/actions/admin-amenities.actions';
import { getPublicNearbyPlacesForMap } from '@/app/actions/nearby-places.actions';
import { getPublicListingsByUser } from '@/app/actions/user-listings.actions';
import { resolvePosterByKey } from '@/app/actions/poster.actions';
import { getAccessToken } from '@/lib/cookies';

type PageProps = {
  params: { userId: string };
};

function PosterFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f4f7f6] text-sm font-medium text-slate-600">
      Đang tải…
    </div>
  );
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolved = await resolvePosterByKey(params.userId);
  if (!resolved) {
    return { title: 'Người đăng | LANDIFI' };
  }
  const { items, total } = await getPublicListingsByUser(resolved.accountId, {
    limit: 1,
  });
  const name =
    resolved.fullname?.trim() ||
    items[0]?.contactName?.trim() ||
    `Người đăng #${resolved.accountId}`;
  return {
    title: `Tin của ${name} | LANDIFI`,
    description: `${total} tin đăng đang hiển thị của ${name} trên LANDIFI.`,
  };
}

async function NguoiDangContent({ userId }: { userId: string }) {
  const resolved = await resolvePosterByKey(userId);
  if (!resolved) notFound();

  const isLoggedIn = Boolean(getAccessToken());
  const [{ items, total }, utilities, amenityFilters] = await Promise.all([
    getPublicListingsByUser(resolved.accountId, { limit: 100 }),
    getPublicNearbyPlacesForMap({ maxItems: 2000 }),
    getAmenityFilterGroupsForPublic(),
  ]);
  const samples = items.map((item) => {
    const {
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

  const first = samples[0];
  const posterName =
    resolved.fullname?.trim() ||
    first?.contactName?.trim() ||
    `Người đăng #${resolved.accountId}`;
  const avatarUrl = resolved.avatarUrl ?? first?.contactAvatarUrl ?? null;
  const posterType = first?.posterType;
  const publicCode = resolved.publicCode || first?.ownerPublicCode || null;

  return (
    <PosterListingsView
      posterName={posterName}
      posterType={posterType}
      avatarUrl={avatarUrl}
      publicCode={publicCode}
      userKey={userId}
      accountId={resolved.accountId}
      listings={samples}
      total={total || samples.length}
      isLoggedIn={isLoggedIn}
      utilities={utilities}
      amenityFilterGroups={amenityFilters.groups}
      specialAmenityLabels={amenityFilters.specialLabels}
    />
  );
}

export default function NguoiDangPage({ params }: PageProps) {
  return (
    <Suspense fallback={<PosterFallback />}>
      <NguoiDangContent userId={params.userId} />
    </Suspense>
  );
}
