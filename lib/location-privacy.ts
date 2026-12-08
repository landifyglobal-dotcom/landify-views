/** Ẩn vị trí tin đăng — kiểu dữ liệu + nhãn (khớp nestjs-gis-ms apps/common/location-privacy.constant.ts) */

export type PrivacyLevel = 0 | 1 | 2;

export type PublicLocationPreviewInput = {
  listingId?: string;
  latitude: number;
  longitude: number;
  privacyLevel: PrivacyLevel;
  address?: string;
  houseNumber?: string;
  street?: string;
  ward?: string;
};

export type PublicLocationPreview = {
  privacyLevel: PrivacyLevel;
  publicAddress: string;
  publicLatitude: number | null;
  publicLongitude: number | null;
  radiusM: number;
  roadName: string | null;
  gridFallback: boolean;
  enabled: boolean;
  allowedLevels: PrivacyLevel[];
};

export const PRIVACY_OPTIONS: Array<{ level: PrivacyLevel; title: string; hint: string }> = [
  { level: 0, title: 'Công khai đầy đủ', hint: 'Hiện số nhà và ghim đúng vị trí' },
  { level: 1, title: 'Ẩn số nhà', hint: 'Hiện hẻm & tên đường, ghim ước tính gần vị trí' },
  { level: 2, title: 'Chỉ hiện tên đường', hint: 'Ẩn số nhà & hẻm, ghim ước tính trong khu vực' },
];

/** Tiêu đề + nội dung ghi chú tin ẩn vị trí (panel chi tiết hiển thị tách hai phần) */
export const PRIVACY_NOTE_TITLE = 'Toạ độ ngẫu nhiên';
export const PRIVACY_NOTE_BODY = 'Liên hệ môi giới để được xem phòng trực tiếp.';
export const PRIVACY_PUBLIC_NOTE = 'Toạ độ ngẫu nhiên, liên hệ môi giới để được xem phòng trực tiếp.';

export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
