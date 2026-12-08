/**
 * Điểm chất lượng tin đăng — kiểu dữ liệu + đọc form đăng tin thành dữ liệu chấm nháp.
 * Khớp nestjs-gis-ms: POST /listings/preview-score (apps/gis_service/.../listing-quality.logic.ts).
 */

export type ListingScoreItem = {
  code: string;
  label: string;
  points: number;
  max: number;
  met: boolean;
  note?: string;
};

export type ListingScoreGroup = {
  code: 'media' | 'cost' | 'content' | 'realtime';
  label: string;
  score: number;
  max: number;
  items: ListingScoreItem[];
};

export type ListingScoreResult = {
  score: number;
  max: number;
  attainableMax: number;
  flags: string[];
  groups: ListingScoreGroup[];
};

export type ListingScoreInput = {
  id?: string;
  title?: string;
  description?: string;
  price?: number;
  area?: number;
  wardId?: number;
  roomTypeName?: string;
  /** Cung đường + hẻm / mặt tiền + vị trí → so giá với tin tương đương */
  roadNameId?: string;
  street?: string;
  latitude?: number;
  longitude?: number;
  imageCount?: number;
  hasVideo?: boolean;
  /** Link YouTube / TikTok — backend tính như có video */
  videoLinkCount?: number;
  electricityPrice?: number;
  waterPrice?: number;
  serviceFee?: number;
  deposit?: number;
  depositMonths?: number;
  minLeaseMonths?: number;
  amenityCount?: number;
};

/**
 * Tiêu chí hệ thống chưa thu thập dữ liệu — hiện "Sắp có", không tính là việc người đăng cần làm.
 * gps_checkin đã có (nút "Xác thực vị trí" ở trang chi tiết tin, 2026-12-04) nên không còn ở đây.
 */
export const NOT_YET_COLLECTED = new Set(['media_fresh']);

/** Bước của form chứa trường liên quan (để nút "Sửa" nhảy tới đúng chỗ) */
export const ITEM_STEP: Record<string, number> = {
  video: 3,
  images: 3,
  price_band: 1,
  utilities: 1,
  terms: 1,
  length: 3,
  amenities: 1,
  clean: 3,
};

/** Gợi ý hành động ngắn cho từng tiêu chí chưa đạt */
export const ITEM_TIP: Record<string, string> = {
  video: 'Thêm video quay thực tế căn phòng (tải lên hoặc link YouTube / TikTok)',
  images: 'Đăng từ 6 ảnh thật trở lên',
  price_band: 'Kiểm tra lại giá thuê so với khu vực',
  utilities: 'Nhập đủ giá điện, nước và phí dịch vụ (0 nếu miễn phí)',
  terms: 'Ghi rõ tiền cọc và thời hạn thuê tối thiểu',
  length: 'Viết mô tả từ 150 đến 500 từ',
  amenities: 'Chọn tiện ích / nội thất hoặc nêu tiện ích xung quanh trong mô tả',
  clean: 'Bỏ từ câu view ("giá sốc", "rẻ nhất"…) và hạn chế viết HOA',
  gps_checkin: 'Lưu tin, rồi mở trang chi tiết tin và bấm "Xác thực vị trí" khi đang ở phòng',
};


/** Cùng cách đọc với asNumber() của action lưu tin — ô tiền / số thập phân đã chuẩn hoá qua input ẩn */
function num(form: FormData, key: string): number | undefined {
  const raw = String(form.get(key) ?? '').trim().replace(/,/g, '');
  if (!raw) return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Mô tả là HTML từ trình soạn thảo → lấy chữ để đếm từ / kiểm tra câu view */
export function htmlToText(html: string): string {
  return html
    .replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Đọc form đăng tin (cùng tên trường mà action lưu tin dùng). Ảnh / video lấy từ state của ô media
 * vì chúng chỉ được ghi vào FormData lúc bấm lưu.
 */
export function readListingScoreInput(
  form: HTMLFormElement,
  media: { imageCount: number; hasVideo: boolean; videoLinkCount?: number; listingId?: string | null },
): ListingScoreInput {
  const fd = new FormData(form);
  const wardRaw = String(fd.get('wardId') ?? '').trim();
  const depositMode = num(fd, 'depositMonths');
  return {
    ...(media.listingId ? { id: media.listingId } : {}),
    title: String(fd.get('title') ?? '').trim() || undefined,
    description: htmlToText(String(fd.get('description') ?? '')).slice(0, 20000) || undefined,
    price: num(fd, 'price'),
    area: num(fd, 'area'),
    wardId: /^\d+$/.test(wardRaw) ? Number(wardRaw) : undefined,
    roomTypeName: String(fd.get('roomType') ?? '').trim() || undefined,
    roadNameId: /^\d+$/.test(String(fd.get('roadNameId') ?? '').trim()) ? String(fd.get('roadNameId')).trim() : undefined,
    street: String(fd.get('street') ?? '').trim() || undefined,
    latitude: num(fd, 'lat'),
    longitude: num(fd, 'lng'),
    imageCount: media.imageCount,
    hasVideo: media.hasVideo,
    videoLinkCount: media.videoLinkCount ?? 0,
    electricityPrice: num(fd, 'electricPrice'),
    waterPrice: num(fd, 'waterPrice'),
    serviceFee: num(fd, 'serviceFee'),
    // Cọc theo số tiền (deposit > 0) hoặc theo số tháng (depositMonths)
    deposit: num(fd, 'deposit') || undefined,
    depositMonths: depositMode,
    minLeaseMonths: num(fd, 'minLeaseMonths'),
    amenityCount: new Set(fd.getAll('amenities').map((v) => String(v).trim()).filter(Boolean)).size,
  };
}
