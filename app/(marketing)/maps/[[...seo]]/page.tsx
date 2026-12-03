import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { Suspense } from 'react';
import { RoomListingsMap } from '@/components/maps/RoomListingsMap';
import { loadMapAccount } from '@/lib/server/map-account';
import { getAmenityFilterGroupsForPublic } from '@/app/actions/admin-amenities.actions';
import { resolvePosterByKey } from '@/app/actions/poster.actions';
import {
  getPublicListingsByUser,
  getPublicListingsForMap,
} from '@/app/actions/user-listings.actions';
import { getPublicNearbyPlacesForMap } from '@/app/actions/nearby-places.actions';
import { getAccessToken } from '@/lib/cookies';
import { userListingToMapSample } from '@/lib/map-listing-sample';
import { buildPosterPublicPath } from '@/lib/poster-public-path';
import { mapSeoMeta, parseMapSeo, type MapSeoFilters } from '@/lib/map-seo';

type SearchParams = Record<string, string | string[] | undefined>;
type PageProps = { params: { seo?: string[] }; searchParams?: SearchParams };

/** Nhãn tiện ích do admin cấu hình — slug tiện ích mới cũng thành URL hợp lệ */
async function amenityLabels() {
  const { groups } = await getAmenityFilterGroupsForPublic();
  return groups.flatMap((g) => g.items);
}

const posterOf = (sp?: SearchParams) => String((Array.isArray(sp?.poster) ? sp?.poster[0] : sp?.poster) || '').trim();

/**
 * SEO: /maps/{loai-hinh}/{khu-vuc}/{khoang-gia}/{tien-ich} — tiêu đề, mô tả, canonical theo bộ lọc.
 * Tổ hợp nhiều tiêu chí / query lọc → noindex,follow (tránh trang mỏng / trùng lặp).
 */
export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  if (posterOf(searchParams)) {
    return { title: 'Bản đồ tin của người đăng | LANDIFI', robots: { index: false, follow: true } };
  }
  const parsed = parseMapSeo(params.seo ?? [], searchParams ?? {}, await amenityLabels());
  if (parsed.kind !== 'ok') return { title: 'Bản đồ phòng trọ Cần Thơ | LANDIFI' };
  const meta = mapSeoMeta(parsed.filters);
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical: parsed.canonicalPath },
    robots: meta.indexable ? undefined : { index: false, follow: true },
    openGraph: { title: meta.title, description: meta.description, url: parsed.canonicalPath, type: 'website' },
  };
}

function MapsFallback() {
  return (
    <div className="flex min-h-[100svh] items-center justify-center bg-[#f4f8f6] text-sm font-medium text-slate-600">
      Đang tải bản đồ…
    </div>
  );
}

async function MapsWithListings({
  posterKey,
  seoFilters,
}: {
  posterKey?: string;
  /** Bộ lọc đọc từ URL SEO — có thì ưu tiên hơn bộ lọc đã lưu trong phiên */
  seoFilters?: MapSeoFilters | null;
}) {
  const isLoggedIn = Boolean(getAccessToken());
  const accountPromise = isLoggedIn ? loadMapAccount() : Promise.resolve(null);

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
      accountPromise,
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
        amenityFilterGroups={amenityFilters.groups}
        specialAmenityLabels={amenityFilters.specialLabels}
        account={account}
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
    accountPromise,
  ]);

  return (
    <RoomListingsMap
      listings={allListings.map((item) => userListingToMapSample(item, isLoggedIn))}
      utilities={utilities}
      isLoggedIn={isLoggedIn}
      amenityFilterGroups={amenityFilters.groups}
      specialAmenityLabels={amenityFilters.specialLabels}
      account={account}
      seoFilters={seoFilters ?? null}
    />
  );
}

export default async function MapsPage({ params, searchParams }: PageProps) {
  const posterKey = posterOf(searchParams);
  if (posterKey) {
    return (
      <Suspense fallback={<MapsFallback />} key={posterKey}>
        <MapsWithListings posterKey={posterKey} />
      </Suspense>
    );
  }

  // URL SEO → bộ lọc; slug phụ / sai thứ tự / ?ward= cũ → 301 về URL chuẩn
  const parsed = parseMapSeo(params.seo ?? [], searchParams ?? {}, await amenityLabels());
  if (parsed.kind === 'notFound') notFound();
  if (parsed.kind === 'redirect') permanentRedirect(parsed.to);

  return (
    <Suspense fallback={<MapsFallback />} key="all">
      <MapsWithListings seoFilters={parsed.hasFilters ? parsed.filters : null} />
    </Suspense>
  );
}
