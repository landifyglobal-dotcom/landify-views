import type { SampleRoomListing } from '@/lib/sample-room-listings';

const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });

const positive = (v: number | null | undefined): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;

export type ListingAreaSummary = {
  /** Diện tích phòng (m²): người đăng nhập, mặc định dài × rộng — null nếu tin không có */
  room: string | null;
  /** Dài × rộng (m), vd "4 × 5 m" — null nếu thiếu 1 trong 2 chiều */
  dimensions: string | null;
  /** Diện tích sử dụng (m²) — `area`, gồm cả gác lửng nếu có */
  usable: string | null;
};

/**
 * Diện tích hiển thị trên tin: diện tích phòng (kèm dài × rộng) và diện tích sử dụng (DTSD).
 * Khớp form đăng tin (ListingAreaFields): `roomArea` mặc định = dài × rộng, `area` = DTSD.
 */
export function listingAreaSummary(
  listing: Pick<SampleRoomListing, 'area' | 'roomArea' | 'roomLength' | 'roomWidth'>,
): ListingAreaSummary {
  const length = positive(listing.roomLength);
  const width = positive(listing.roomWidth);
  const room = positive(listing.roomArea) ?? (length && width ? length * width : null);
  const usable = positive(listing.area);
  return {
    room: room !== null ? `${nf.format(room)} m²` : null,
    dimensions: length && width ? `${nf.format(length)} × ${nf.format(width)} m` : null,
    usable: usable !== null ? `${nf.format(usable)} m²` : null,
  };
}
