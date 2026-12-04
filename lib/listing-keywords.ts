import type { SampleRoomListing } from '@/lib/sample-room-listings';

/**
 * Từ khoá kèm theo tin đăng (trang chi tiết) → link /tin-dang-tro đã lọc sẵn để tìm tin liên quan.
 * Tham số URL của trang danh sách — dùng chung cho việc tạo link và đọc lại bộ lọc.
 */
export const BROWSE_PATH = '/tin-dang-tro';

export const BROWSE_PARAM = {
  q: 'q',
  ward: 'phuong',
  roomType: 'loai',
  /** Khoảng giá đồng: "2000000-3000000", "10000000-" (không giới hạn trên), "-1500000" */
  price: 'gia',
  /** Diện tích tối thiểu (m²) */
  area: 'dt',
  /** Tiện nghi — lặp lại được: ?tien-nghi=Máy lạnh&tien-nghi=Wifi */
  amenity: 'tien-nghi',
  /** Chỉ tin có video: ?video=1 */
  video: 'video',
} as const;

/** Bộ lọc đọc từ URL; chỉ có các trường người dùng truyền vào */
export type BrowseUrlQuery = {
  q?: string;
  ward?: string;
  roomTypes?: string[];
  priceMin?: number;
  priceMax?: number | null;
  areaMin?: number;
  amenities?: string[];
  /** Chỉ tin có video (tải lên hoặc YouTube / TikTok) */
  video?: boolean;
};

export type ListingKeyword = {
  label: string;
  href: string;
  kind: 'area' | 'type' | 'price' | 'size' | 'amenity';
};

type SearchParamsInput = Record<string, string | string[] | undefined> | URLSearchParams | null | undefined;

const TEXT_MAX = 80;
const AMENITY_MAX = 10;

function all(params: SearchParamsInput, key: string): string[] {
  if (!params) return [];
  const raw = params instanceof URLSearchParams ? params.getAll(key) : params[key];
  const list = Array.isArray(raw) ? raw : raw == null ? [] : [raw];
  return list.map((v) => v.trim().slice(0, TEXT_MAX)).filter(Boolean);
}

function parseMoney(v: string): number | null {
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 && n <= 1_000_000_000 ? Math.round(n) : null;
}

/** Đọc bộ lọc từ URL /tin-dang-tro. Trả null nếu URL không có tham số lọc nào hợp lệ. */
export function parseBrowseUrlQuery(params: SearchParamsInput): BrowseUrlQuery | null {
  const out: BrowseUrlQuery = {};
  const [q] = all(params, BROWSE_PARAM.q);
  if (q) out.q = q;
  const [ward] = all(params, BROWSE_PARAM.ward);
  if (ward) out.ward = ward;
  const roomTypes = all(params, BROWSE_PARAM.roomType).slice(0, AMENITY_MAX);
  if (roomTypes.length) out.roomTypes = roomTypes;
  const [price] = all(params, BROWSE_PARAM.price);
  if (price && /^\d*-\d*$/.test(price)) {
    const [lo, hi] = price.split('-');
    const min = parseMoney(lo);
    const max = parseMoney(hi);
    if (min !== null || max !== null) {
      out.priceMin = min ?? 0;
      out.priceMax = max !== null && max >= (min ?? 0) ? max : null;
    }
  }
  const [area] = all(params, BROWSE_PARAM.area);
  const areaMin = Number(area);
  if (area && Number.isFinite(areaMin) && areaMin > 0 && areaMin <= 1000) out.areaMin = Math.round(areaMin);
  const amenities = all(params, BROWSE_PARAM.amenity).slice(0, AMENITY_MAX);
  if (amenities.length) out.amenities = amenities;
  const [video] = all(params, BROWSE_PARAM.video);
  if (video === '1') out.video = true;
  return Object.keys(out).length ? out : null;
}

/** Tên phường/xã gọn cho nhãn: "Phường Ninh Kiều" → "Ninh Kiều" */
export function shortWardName(ward: string): string {
  return ward.replace(/^(phường|xã|thị trấn)\s+/i, '').trim();
}

/** Khoảng giá phổ biến khi tìm trọ — tin nằm ở khoảng nào thì gợi ý khoảng đó */
const PRICE_BANDS: Array<{ min: number; max: number | null; label: string }> = [
  { min: 0, max: 1_500_000, label: 'dưới 1,5 triệu' },
  { min: 1_500_000, max: 2_000_000, label: '1,5 – 2 triệu' },
  { min: 2_000_000, max: 3_000_000, label: '2 – 3 triệu' },
  { min: 3_000_000, max: 5_000_000, label: '3 – 5 triệu' },
  { min: 5_000_000, max: 7_000_000, label: '5 – 7 triệu' },
  { min: 7_000_000, max: 10_000_000, label: '7 – 10 triệu' },
  { min: 10_000_000, max: null, label: 'trên 10 triệu' },
];

export function priceBandOf(price: number) {
  if (!(price > 0)) return null;
  return PRICE_BANDS.find((b) => price >= b.min && (b.max === null || price < b.max)) ?? null;
}

export function browseHref(query: BrowseUrlQuery): string {
  const qs = new URLSearchParams();
  if (query.q) qs.set(BROWSE_PARAM.q, query.q);
  if (query.ward) qs.set(BROWSE_PARAM.ward, query.ward);
  query.roomTypes?.forEach((t) => qs.append(BROWSE_PARAM.roomType, t));
  if (query.priceMin !== undefined || query.priceMax !== undefined) {
    qs.set(BROWSE_PARAM.price, `${query.priceMin || ''}-${query.priceMax ?? ''}`);
  }
  if (query.areaMin) qs.set(BROWSE_PARAM.area, String(query.areaMin));
  query.amenities?.forEach((a) => qs.append(BROWSE_PARAM.amenity, a));
  if (query.video) qs.set(BROWSE_PARAM.video, '1');
  const s = qs.toString();
  return s ? `${BROWSE_PATH}?${s}` : BROWSE_PATH;
}

/**
 * Cụm "có tiện nghi" tự nhiên: "WC riêng" → "có WC riêng" (giữ chữ viết tắt), "Nóng lạnh" → "có nóng lạnh",
 * "Cho nuôi thú cưng" → "cho nuôi thú cưng" (tiện nghi đã là động từ thì không thêm "có").
 */
export function amenityPhrase(amenity: string): string {
  const a = amenity.trim();
  const lowered = /^\p{Lu}\p{Ll}/u.test(a) ? a.charAt(0).toLocaleLowerCase('vi') + a.slice(1) : a;
  return /^(cho|được|không|miễn|gần|có)\s/i.test(a) ? lowered : `có ${lowered}`;
}

const isBlank = (v: string | undefined | null) => !v || !v.trim() || v.trim() === '—';

/**
 * Từ khoá của tin: khu vực, loại phòng, mức giá, diện tích, cung đường, tiện nghi — và vài cụm kết hợp
 * hay được tìm (loại phòng + phường, phường + mức giá). Mỗi từ khoá là 1 link danh sách đã lọc.
 */
export function buildListingKeywords(
  listing: Pick<SampleRoomListing, 'ward' | 'roomType' | 'price' | 'area' | 'amenities' | 'roadName'>,
  { amenityLimit = 6 }: { amenityLimit?: number } = {},
): ListingKeyword[] {
  const out: ListingKeyword[] = [];
  const seen = new Set<string>();
  const push = (label: string, query: BrowseUrlQuery, kind: ListingKeyword['kind']) => {
    const href = browseHref(query);
    const key = label.toLocaleLowerCase('vi');
    if (seen.has(key) || seen.has(href)) return;
    seen.add(key);
    seen.add(href);
    out.push({ label, href, kind });
  };

  const ward = isBlank(listing.ward) ? null : listing.ward.trim();
  const wardName = ward ? shortWardName(ward) : null;
  const roomType = isBlank(listing.roomType) ? null : listing.roomType.trim();
  const band = priceBandOf(listing.price);
  const bandQuery = band ? { priceMin: band.min, priceMax: band.max } : null;

  if (ward && wardName) push(`Phòng trọ ${wardName}`, { ward }, 'area');
  if (roomType) push(roomType, { roomTypes: [roomType] }, 'type');
  if (roomType && ward && wardName) push(`${roomType} ${wardName}`, { ward, roomTypes: [roomType] }, 'type');
  if (bandQuery && band) push(`Phòng trọ ${band.label}`, bandQuery, 'price');
  if (bandQuery && band && ward && wardName) push(`Trọ ${wardName} ${band.label}`, { ward, ...bandQuery }, 'price');
  const road = listing.roadName?.trim();
  if (road && !isBlank(road)) {
    push(`Phòng trọ ${/^(đường|hẻm|kiệt)\s/i.test(road) ? road : `đường ${road}`}`, { q: road }, 'area');
  }
  if (listing.area >= 10) {
    const size = Math.floor(listing.area / 5) * 5;
    push(`Phòng từ ${size} m²`, { areaMin: size }, 'size');
  }
  listing.amenities
    .map((a) => a.trim())
    .filter(Boolean)
    .slice(0, amenityLimit)
    .forEach((a) => push(`Trọ ${amenityPhrase(a)}`, { amenities: [a] }, 'amenity'));
  return out;
}

/** Tiêu đề mô tả bộ lọc từ URL — dùng cho <title> trang danh sách đã lọc */
export function describeBrowseQuery(query: BrowseUrlQuery): string | null {
  const parts: string[] = [];
  parts.push(query.roomTypes?.length === 1 ? query.roomTypes[0] : 'Phòng trọ');
  if (query.ward) parts.push(shortWardName(query.ward));
  if (query.q) parts.push(`“${query.q}”`);
  if (query.priceMin !== undefined || query.priceMax !== undefined) {
    const band = PRICE_BANDS.find((b) => b.min === (query.priceMin ?? 0) && b.max === (query.priceMax ?? null));
    if (band) parts.push(band.label);
  }
  if (query.areaMin) parts.push(`từ ${query.areaMin} m²`);
  if (query.amenities?.length) parts.push(query.amenities.map(amenityPhrase).join(', '));
  if (query.video) parts.push('có video');
  return parts.length > 1 || query.roomTypes?.length === 1 ? parts.join(' ') : null;
}
