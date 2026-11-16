/** Nguồn tin đăng — 2 luồng chính */
export const LISTING_SOURCES = ['user', 'scraped'] as const;
export type ListingSource = (typeof LISTING_SOURCES)[number];

export const LISTING_SOURCE_USER: ListingSource = 'user';
export const LISTING_SOURCE_SCRAPED: ListingSource = 'scraped';

export const LISTING_SOURCE_LABEL: Record<ListingSource, string> = {
  user: 'Người dùng đăng',
  scraped: 'Thu thập (cào web)',
};

export function normalizeListingSource(raw?: string | null): ListingSource {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'scraped' || s === 'crawl' || s === 'crawled') return 'scraped';
  return 'user';
}

export function isListingSource(value: unknown): value is ListingSource {
  return value === 'user' || value === 'scraped';
}
