import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { RoomListingDetail } from '@/components/listings/RoomListingDetail';
import { getPublicListingBySlugCode } from '@/app/actions/user-listings.actions';
import { getPublicAmenityCatalog } from '@/app/actions/admin-amenities.actions';
import { getAccessToken } from '@/lib/cookies';
import { maskContactPhone } from '@/lib/contact-phone';
import { buildListingPublicPath } from '@/lib/listing-slug';
import { prefetchListingDetail } from '@/lib/listing-detail-prefetch';

type PageProps = {
  params: { slug: string; code: string };
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const data = await getPublicListingBySlugCode(params.slug, params.code, {
    countView: false,
  });
  if (!data) {
    return { title: 'Không tìm thấy tin đăng | LANDIFI' };
  }
  const { sample } = data;
  return {
    title: `${sample.title} | LANDIFI`,
    description: `${sample.address} · ${sample.area} m² · ${sample.price.toLocaleString('vi-VN')}đ/tháng`,
  };
}

export default async function TinDangTroSlugCodePage({ params }: PageProps) {
  const data = await getPublicListingBySlugCode(params.slug, params.code, {
    countView: true,
  });
  if (!data) notFound();

  const canonical = buildListingPublicPath({
    slug: data.listing.slug,
    code: data.listing.code,
    title: data.listing.title,
    id: data.listing.id,
  });
  const current = `/tin-dang-tro/${encodeURIComponent(params.slug)}/${encodeURIComponent(params.code)}`;
  if (canonical !== current) {
    redirect(canonical);
  }

  const isLoggedIn = Boolean(getAccessToken());
  const listing = {
    ...data.sample,
    contactPhone: maskContactPhone(data.sample.contactPhone, isLoggedIn),
  };
  // Tiện ích xung quanh, tin gần đây, phân tích giá, đối tác dịch vụ: lấy song song ngay khi render
  // (backend ~5ms/truy vấn) thay vì 9–14 server action nối đuôi nhau sau khi trang hiện
  const [prefetch, amenityCatalog] = await Promise.all([prefetchListingDetail(data.sample), getPublicAmenityCatalog()]);

  return (
    <RoomListingDetail listing={listing} isLoggedIn={isLoggedIn} prefetch={prefetch} amenityCatalog={amenityCatalog} />
  );
}
