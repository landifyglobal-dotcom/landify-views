import type { MetadataRoute } from 'next';
import { getArticleSitemap } from '@/app/actions/articles.actions';
import { getPublicListings } from '@/app/actions/user-listings.actions';
import { articleCategoryPath, articlePath, siteUrl } from '@/lib/articles';
import { buildListingPublicPath } from '@/lib/listing-slug';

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
  for (let page = 1; page <= MAX_LISTING_PAGES; page += 1) {
    const listings = await getPublicListings({ page, limit: 100 });
    for (const l of listings) {
      if (l.isExpired) continue;
      entries.push({
        url: `${base}${buildListingPublicPath({ slug: l.slug, code: l.code, title: l.title, id: l.id })}`,
        lastModified: l.updatedAt ? new Date(l.updatedAt) : undefined,
        changeFrequency: 'daily',
        priority: 0.8,
      });
    }
    if (listings.length < 100) break;
  }
  return entries;
}
