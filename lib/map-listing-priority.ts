import type { SampleRoomListing } from '@/lib/sample-room-listings';

/** Trần số tin hiển thị cùng lúc trên bản đồ (khi phóng to). */
export const MAP_LISTING_MAX = 1500;
/** Số tin tối thiểu trong khung nhìn khi thu nhỏ nhất. */
export const MAP_LISTING_MIN = 2;
/** Từ mức zoom này trở xuống chỉ hiện MAP_LISTING_MIN tin. */
const ZOOM_AT_MIN = 9;
/** Mỗi mức zoom tăng, số tin cho phép nhân lên ~3 lần: 2 → 6 → 18 → … → 1458 (zoom 15) → 1500. */
const GROWTH_PER_ZOOM = 3;
/** Tin đăng trong vòng N ngày được coi là "mới đăng". */
export const NEW_LISTING_DAYS = 7;

/** Số tin tối đa trong khung nhìn theo mức zoom (2 … 1500). */
export function mapListingQuota(zoom: number): number {
  if (!Number.isFinite(zoom) || zoom <= ZOOM_AT_MIN) return MAP_LISTING_MIN;
  const n = Math.round(MAP_LISTING_MIN * GROWTH_PER_ZOOM ** (zoom - ZOOM_AT_MIN));
  return Math.min(MAP_LISTING_MAX, Math.max(MAP_LISTING_MIN, n));
}

/**
 * Nhóm ưu tiên (số nhỏ = ưu tiên cao):
 * 0 tin mới đăng · 1 tin gia hạn · 2 tin chủ nhà · 3 tin khách / còn lại.
 */
export function listingPriorityTier(item: SampleRoomListing, now = Date.now()): 0 | 1 | 2 | 3 {
  const posted = Date.parse(item.postedAt);
  if (Number.isFinite(posted) && now - posted <= NEW_LISTING_DAYS * 86_400_000) return 0;
  if ((item.renewalCount ?? 0) > 0) return 1;
  if (item.posterType === 'chu_nha') return 2;
  return 3;
}

/** So sánh: nhóm ưu tiên → điểm uy tín người đăng → điểm chất lượng tin → mới đăng hơn. */
export function compareListingPriority(a: SampleRoomListing, b: SampleRoomListing, now = Date.now()): number {
  const tier = listingPriorityTier(a, now) - listingPriorityTier(b, now);
  if (tier !== 0) return tier;
  const rep = (b.posterReputation ?? 50) - (a.posterReputation ?? 50);
  if (rep !== 0) return rep;
  const quality = (b.qualityScore ?? 0) - (a.qualityScore ?? 0);
  if (quality !== 0) return quality;
  return (Date.parse(b.postedAt) || 0) - (Date.parse(a.postedAt) || 0);
}

/**
 * Chọn tin hiển thị trên bản đồ: chỉ tin nằm trong khung nhìn, sắp theo ưu tiên và cắt theo mức zoom.
 * Tin đang chọn luôn được giữ lại.
 */
export function pickListingsForViewport(
  listings: SampleRoomListing[],
  bounds: { contains(lngLat: [number, number]): boolean } | null,
  zoom: number,
  keepId?: string | null,
): SampleRoomListing[] {
  const now = Date.now();
  const inView = bounds ? listings.filter((l) => bounds.contains([l.lng, l.lat])) : listings;
  const sorted = [...inView].sort((a, b) => compareListingPriority(a, b, now));
  const picked = sorted.slice(0, mapListingQuota(zoom));
  if (keepId && !picked.some((l) => l.id === keepId)) {
    const keep = listings.find((l) => l.id === keepId);
    if (keep) picked.push(keep);
  }
  return picked;
}
