import type { MetadataRoute } from 'next';
import { getArticleSitemap } from '@/app/actions/articles.actions';
import { getPublicListings } from '@/app/actions/user-listings.actions';
import { articleCategoryPath, articlePath, siteUrl } from '@/lib/articles';
import { buildListingPublicPath } from '@/lib/listing-slug';
import {
  amenitySeoSlug,
  POPULAR_AMENITIES,
  PRICE_BANDS,
  ROOM_TYPE_SEO,
  roomTypeSeoByLabel,
  wardByCode,
  wardSeoSlug,
} from '@/lib/map-seo';
import type { UserListing } from '@/lib/user-listings';
import { getPublicBrokerDirectory } from '@/app/actions/personal-profile.actions';
import { brokerProfilePath, BROKER_DIRECTORY_PATH } from '@/lib/broker-profile';

/**
 * Trang bản đồ SEO (/maps/…): loại hình, khoảng giá, tiện ích phổ biến luôn có;
 * khu vực và tổ hợp 2 tiêu chí chỉ đưa vào khi có ≥ 1 tin (tránh trang trống).
 */
function mapSeoEntries(base: string, listings: UserListing[], now: Date): MetadataRoute.Sitemap {
  const counts = new Map<string, number>();
  const bump = (parts: string[]) => {
    const path = `/maps/${parts.join('/')}`;
    counts.set(path, (counts.get(path) ?? 0) + 1);
  };
  const popular = new Set<string>(POPULAR_AMENITIES);
  for (const l of listings) {
    const types = new Set(
      [l.roomType, ...(l.zones ?? []).map((z) => z.roomType)]
        .map((t) => (t ? roomTypeSeoByLabel(t)?.slug : null))
        .filter((x): x is string => Boolean(x)),
    );
    const ward = wardByCode(l.wardId != null ? String(l.wardId) : null);
    const wardSlug = ward ? wardSeoSlug(ward) : null;
    const band = PRICE_BANDS.find((b) => l.price >= b.min && (b.max == null || l.price <= b.max))?.slug ?? null;
    const amen = (l.amenities ?? []).filter((a) => popular.has(a)).map(amenitySeoSlug);
    // Thứ tự đường dẫn chuẩn: loại hình / khu vực / giá / tiện ích
    if (wardSlug) bump([wardSlug]);
    for (const t of types) {
      if (wardSlug) bump([t, wardSlug]);
      if (band) bump([t, band]);
      for (const a of amen) bump([t, a]);
    }
    if (wardSlug && band) bump([wardSlug, band]);
    for (const a of amen) if (wardSlug) bump([wardSlug, a]);
  }

  const always = [
    '/maps/dich-vu-cong',
    '/maps/dich-vu-cong/khan-cap',
    ...ROOM_TYPE_SEO.map((t) => `/maps/${t.slug}`),
    ...PRICE_BANDS.map((b) => `/maps/${b.slug}`),
    ...POPULAR_AMENITIES.map((a) => `/maps/${amenitySeoSlug(a)}`),
  ];
  const out: MetadataRoute.Sitemap = always.map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.7,
  }));
  for (const [path, n] of counts) {
    if (always.includes(path) || n < 1) continue;
    const depth = path.split('/').length - 2; // /maps/a = 1, /maps/a/b = 2
    out.push({ url: `${base}${path}`, lastModified: now, changeFrequency: 'daily', priority: depth === 1 ? 0.7 : 0.6 });
  }
  return out;
}

/** Làm mới sitemap tối đa mỗi giờ */
export const revalidate = 3600;

const MAX_LISTING_PAGES = 20; // 20 × 100 = 2.000 tin

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/tin-dang-tro`, lastModified: now, changeFrequency: 'hourly', priority: 0.9 },
    { url: `${base}/maps`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/tin-tuc`, lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/ho-tro`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${base}/chinh-sach`, changeFrequency: 'yearly', priority: 0.3 },
  ];

  // Bài viết + danh mục có bài (API đã loại bài noindex / chưa tới giờ đăng)
  const articles = await getArticleSitemap();
  for (const c of articles.categories) {
    entries.push({ url: `${base}${articleCategoryPath(c.slug)}`, changeFrequency: 'weekly', priority: 0.6 });
  }
  for (const a of articles.articles) {
    entries.push({
      url: `${base}${articlePath(a.slug)}`,
      lastModified: a.updatedAt ? new Date(a.updatedAt) : undefined,
      changeFrequency: 'weekly',
      priority: 0.7,
    });
  }

  // Tin đăng phòng trọ còn hạn
  const active: UserListing[] = [];
  for (let page = 1; page <= MAX_LISTING_PAGES; page += 1) {
    const listings = await getPublicListings({ page, limit: 100 });
    for (const l of listings) {
      if (l.isExpired) continue;
      active.push(l);
      entries.push({
        url: `${base}${buildListingPublicPath({ slug: l.slug, code: l.code, title: l.title, id: l.id })}`,
        lastModified: l.updatedAt ? new Date(l.updatedAt) : undefined,
        changeFrequency: 'daily',
        priority: 0.8,
      });
    }
    if (listings.length < 100) break;
  }

  // Bản đồ theo loại hình / khu vực / khoảng giá / tiện ích
  entries.push(...mapSeoEntries(base, active, now));

  // Môi giới: danh bạ + hồ sơ đã công khai, đã xác thực, hoàn thiện
  const brokers = await getPublicBrokerDirectory();
  entries.push({ url: `${base}${BROKER_DIRECTORY_PATH}`, lastModified: now, changeFrequency: 'daily', priority: 0.6 });
  for (const b of brokers) {
    entries.push({
      url: `${base}${brokerProfilePath(b)}`,
      lastModified: b.updatedAt ? new Date(b.updatedAt) : undefined,
      changeFrequency: 'weekly',
      priority: 0.6,
    });
  }
  return entries;
}
