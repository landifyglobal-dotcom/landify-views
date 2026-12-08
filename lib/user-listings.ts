import type { RoomListingPosterType, SampleRoomListing } from '@/lib/sample-room-listings';

export type UserListingStatus = 'pending' | 'active' | 'expired' | 'rejected' | 'draft';

export type ListingImageItem = {
  url: string;
  /** listing_images.id — ảnh đã lưu của tin (API nhận id thay cho URL) */
  id?: string;
  /** 0 = ưu tiên cao nhất (ảnh đại diện) */
  priority: number;
};

export type UserListing = SampleRoomListing & {
  ownerAccountId: number;
  /** Mức ẩn vị trí chủ tin đã chọn (form sửa tin) */
  requestedPrivacyLevel?: 0 | 1 | 2;
  status: UserListingStatus;
  /** Backend tính: expired_at < now. Tin hết hạn vẫn hiển thị nhưng nằm cuối danh sách. */
  isExpired?: boolean;
  /** Tin không có hạn (expired_at null) — `expiresAt` khi đó chỉ là ngày đăng */
  noExpiry?: boolean;
  createdAt: string;
  updatedAt: string;
  /** Ảnh đại diện (thường trùng images[0] sau khi sắp xếp priority) */
  coverImage?: string;
  /** Danh sách ảnh kèm index ưu tiên hiển thị */
  imageItems?: ListingImageItem[];
  /**
   * Tiện ích đặc biệt: trọ mới xây — dùng ưu tiên hiển thị trên maps.
   * Đồng bộ với amenities chứa SPECIAL_AMENITY_NEWLY_BUILT.
   */
  isNewlyBuilt?: boolean;
  /** Điểm ưu tiên maps (snapshot lúc lưu) */
  mapPriority?: number;
  /** Tên đường (phục vụ chỉnh sửa) */
  street?: string;
  /** Số nhà (phục vụ chỉnh sửa) */
  houseNumber?: string;
  /** Mã / số phòng — phân biệt các phòng cùng địa chỉ (chống xoá tin đăng lại) */
  roomCode?: string;
  /** Tin nghi ngờ: lựa chọn địa chỉ lệch vị trí ghim */
  locationMismatch?: boolean;
  locationMismatchDetail?: {
    selectedWardId?: string;
    selectedWard?: string;
    selectedStreet?: string;
    pinnedWardId?: string;
    pinnedWard?: string;
    pinnedStreet?: string | null;
    mismatches?: Array<'ward' | 'street'>;
    lat?: number;
    lng?: number;
    checkedAt?: string;
  };
  /** Luồng dữ liệu: người dùng đăng | thu thập */
  listingSource?: 'user' | 'scraped';
  /** Khóa dedupe nguồn cào */
  externalId?: string | null;
  /** URL gốc khi cào */
  sourceUrl?: string | null;
  scrapedAt?: string | null;
};

/**
 * Câu xác nhận khi chủ tin xoá tin. Xoá phía người dùng là xoá mềm: tin gỡ khỏi trang + danh sách của họ,
 * dữ liệu giữ lại cho thống kê; khôi phục / xoá vĩnh viễn do quản trị viên.
 */
/** Bộ lọc quản trị: tin chủ tin đã xoá (xoá mềm) — `?status=deleted` trên /admin/listings */
export const LISTING_DELETED_FILTER = 'deleted';

export const USER_LISTING_STATUS_LABEL: Record<UserListingStatus, string> = {
  pending: 'Chờ duyệt',
  active: 'Đang hiển thị',
  expired: 'Hết hạn',
  rejected: 'Từ chối',
  draft: 'Nháp',
};

export const ROOM_TYPE_OPTIONS = [
  'Phòng đơn',
  'Studio',
  'Căn hộ mini',
  'Nguyên căn',
] as const;

/**
 * Số phòng ngủ chỉ có ý nghĩa với tin một căn loại "Nguyên căn".
 * Cơ sở nhiều khu không dùng: loại phòng của tin chỉ là loại của khu đầu tiên.
 */
export function shouldShowBedrooms(listing: {
  roomType?: string | null;
  isMultiZone?: boolean | null;
}): boolean {
  if (listing.isMultiZone) return false;
  return (
    String(listing.roomType ?? '').normalize('NFC').trim().toLowerCase() ===
    'nguyên căn'
  );
}

/** Loại hình có số WC / số tầng riêng (một căn khép kín) */
const UNIT_DETAIL_ROOM_TYPES = new Set(['studio', 'nguyên căn', 'căn hộ mini']);

/**
 * Số WC và Tầng chỉ ghi nhận cho Studio, Nguyên căn, Căn hộ mini (tin một căn).
 * Phòng đơn / loại khác và cơ sở nhiều khu (tầng nhập theo từng khu) không dùng.
 */
export function shouldShowUnitDetails(listing: {
  roomType?: string | null;
  isMultiZone?: boolean | null;
}): boolean {
  if (listing.isMultiZone) return false;
  return UNIT_DETAIL_ROOM_TYPES.has(String(listing.roomType ?? '').normalize('NFC').trim().toLowerCase());
}

/** Thuộc tính đặc biệt của tin (không phải phân loại người đăng) */
export const SPECIAL_AMENITY_NEWLY_BUILT = 'Trọ mới xây' as const;
export const SPECIAL_AMENITY_SHARED = 'Ở ghép' as const;
export const SPECIAL_AMENITY_PASS = 'Pass trọ' as const;

export const SPECIAL_AMENITIES = [
  SPECIAL_AMENITY_NEWLY_BUILT,
  SPECIAL_AMENITY_SHARED,
  SPECIAL_AMENITY_PASS,
] as const;

export type SpecialAmenity = (typeof SPECIAL_AMENITIES)[number];

export const SPECIAL_AMENITY_META: Record<
  SpecialAmenity,
  { hint: string; mapPriority: number }
> = {
  [SPECIAL_AMENITY_NEWLY_BUILT]: {
    hint: 'Ưu tiên nổi bật trên maps',
    mapPriority: 100,
  },
  [SPECIAL_AMENITY_SHARED]: {
    hint: 'Tìm bạn ở chung phòng / căn',
    mapPriority: 40,
  },
  [SPECIAL_AMENITY_PASS]: {
    hint: 'Sang nhượng hợp đồng đang thuê',
    mapPriority: 40,
  },
};

/** @deprecated dùng SPECIAL_AMENITY_META[*].mapPriority */
export const MAP_PRIORITY_BY_SPECIAL_AMENITY: Record<SpecialAmenity, number> = {
  [SPECIAL_AMENITY_NEWLY_BUILT]: 100,
  [SPECIAL_AMENITY_SHARED]: 40,
  [SPECIAL_AMENITY_PASS]: 40,
};

/** Nhóm tiện ích trọ — bố cục chọn theo chức năng */
export const AMENITY_GROUPS = [
  {
    id: 'equipment',
    label: 'Thiết bị',
    description: 'Tiện nghi trong phòng và đồ gia dụng',
    items: [
      'Máy lạnh',
      'WC riêng',
      'Nóng lạnh',
      'Wifi',
      'Ban công',
      'Tủ quần áo',
      'Giường / nệm',
      'Bếp',
      'Tủ lạnh',
      'Máy giặt',
      'Máy giặt chung',
      'Bàn ghế',
    ] as const,
  },
  {
    id: 'building',
    label: 'Khu vực & an ninh',
    description: 'Tiện ích chung / bảo vệ',
    items: ['Chỗ để xe', 'Camera', 'Bảo vệ', 'Thang máy'] as const,
  },
] as const;

/**
 * Điều kiện thuê dạng cặp Có / Không.
 * - Chọn 1 trong 2 → ghi rõ lên tin
 * - Chưa nêu → không lưu gì (không suy ra là có hoặc không)
 */
export const RENTAL_CONDITION_PAIRS = [
  {
    id: 'curfew',
    label: 'Giờ giấc',
    allowLabel: 'Tự do',
    denyLabel: 'Giới hạn giờ',
    allow: 'Giờ giấc tự do',
    deny: 'Giới hạn giờ',
  },
  {
    id: 'pets',
    label: 'Nuôi thú cưng',
    allowLabel: 'Cho nuôi',
    denyLabel: 'Không cho nuôi',
    allow: 'Cho nuôi thú cưng',
    deny: 'Không cho nuôi thú cưng',
  },
  {
    id: 'smoking',
    label: 'Hút thuốc',
    allowLabel: 'Được hút',
    denyLabel: 'Không hút',
    allow: 'Được hút thuốc',
    deny: 'Không hút thuốc',
  },
  {
    id: 'landlord',
    label: 'Chung chủ',
    allowLabel: 'Không chung chủ',
    denyLabel: 'Chung chủ',
    allow: 'Không chung chủ',
    deny: 'Chung chủ',
  },
] as const;

/** Điều kiện ưu tiên đối tượng — chọn được nhiều; không chọn = chưa nêu */
export const RENTAL_PREFERENCE_OPTIONS = [
  'Chỉ cho sinh viên',
  'Chỉ cho nữ',
  'Chỉ cho nam',
  'Khu nữ riêng',
  'Khu nam riêng',
  'Ưu tiên người đi làm',
] as const;

export const RENTAL_CONDITION_VALUES = [
  ...RENTAL_CONDITION_PAIRS.flatMap((p) => [p.allow, p.deny]),
  ...RENTAL_PREFERENCE_OPTIONS,
] as const;

export const AMENITY_OPTIONS = [
  ...SPECIAL_AMENITIES,
  ...AMENITY_GROUPS.flatMap((group) => [...group.items]),
  ...RENTAL_CONDITION_VALUES,
] as const;

export type AmenityOption = (typeof AMENITY_OPTIONS)[number];
export type RentalConditionPairId = (typeof RENTAL_CONDITION_PAIRS)[number]['id'];
export type RentalConditionChoice = 'allow' | 'deny' | 'unset';

export function getRentalConditionChoice(
  amenities: string[] | undefined,
  pairId: RentalConditionPairId,
): RentalConditionChoice {
  const pair = RENTAL_CONDITION_PAIRS.find((p) => p.id === pairId);
  if (!pair || !amenities?.length) return 'unset';
  if (amenities.includes(pair.allow)) return 'allow';
  if (amenities.includes(pair.deny)) return 'deny';
  return 'unset';
}

export function hasSpecialAmenity(amenities: string[] | undefined, key: SpecialAmenity) {
  return Boolean(amenities?.includes(key));
}

export function isNewlyBuiltListing(listing: { amenities?: string[]; isNewlyBuilt?: boolean }) {
  if (listing.isNewlyBuilt === true) return true;
  return hasSpecialAmenity(listing.amenities, SPECIAL_AMENITY_NEWLY_BUILT);
}

export function isSharedRoomListing(listing: { amenities?: string[] }) {
  return hasSpecialAmenity(listing.amenities, SPECIAL_AMENITY_SHARED);
}

export function isPassRoomListing(listing: { amenities?: string[] }) {
  return hasSpecialAmenity(listing.amenities, SPECIAL_AMENITY_PASS);
}

/** Điểm ưu tiên khi vẽ / sắp xếp trên maps — dùng sau này cho marker nổi bật */
export function getListingMapPriority(listing: { amenities?: string[]; isNewlyBuilt?: boolean }) {
  let score = 0;
  for (const key of SPECIAL_AMENITIES) {
    if (key === SPECIAL_AMENITY_NEWLY_BUILT && listing.isNewlyBuilt) {
      score += SPECIAL_AMENITY_META[key].mapPriority;
      continue;
    }
    if (hasSpecialAmenity(listing.amenities, key)) {
      score += SPECIAL_AMENITY_META[key].mapPriority;
    }
  }
  return score;
}

export function compareListingsByMapPriority<T extends { amenities?: string[]; isNewlyBuilt?: boolean; postedAt?: string }>(
  a: T,
  b: T,
) {
  const diff = getListingMapPriority(b) - getListingMapPriority(a);
  if (diff !== 0) return diff;
  return String(b.postedAt ?? '').localeCompare(String(a.postedAt ?? ''));
}

export const CAN_THO_PROVINCE = 'Cần Thơ' as const;

/** @deprecated Quận cũ — giữ để tương thích tin mẫu / filter cũ */
export const CAN_THO_DISTRICTS = [
  'Ninh Kiều',
  'Bình Thủy',
  'Cái Răng',
  'Ô Môn',
  'Thốt Nốt',
] as const;

/** @deprecated Phường theo quận cũ */
export const CAN_THO_WARDS_BY_DISTRICT: Record<(typeof CAN_THO_DISTRICTS)[number], string[]> = {
  'Ninh Kiều': [
    'Xuân Khánh',
    'An Khánh',
    'An Hòa',
    'An Nghiệp',
    'An Cư',
    'An Hội',
    'An Lạc',
    'An Phú',
    'Cái Khế',
    'Hưng Lợi',
    'Tân An',
    'Thới Bình',
  ],
  'Bình Thủy': [
    'An Thới',
    'Bình Thủy',
    'Bùi Hữu Nghĩa',
    'Long Hòa',
    'Long Tuyền',
    'Thới An Đông',
    'Trà An',
    'Trà Nóc',
  ],
  'Cái Răng': [
    'Ba Láng',
    'Hưng Phú',
    'Hưng Thạnh',
    'Lê Bình',
    'Phú Thứ',
    'Tân Phú',
    'Thường Thạnh',
  ],
  'Ô Môn': [
    'Châu Văn Liêm',
    'Phước Thới',
    'Thới Hòa',
    'Thới Long',
    'Thới An',
    'Trường Lạc',
  ],
  'Thốt Nốt': [
    'Thốt Nốt',
    'Thuận An',
    'Thuận Hưng',
    'Thới Thuận',
    'Trung Kiên',
    'Trung Nhứt',
    'Tân Hưng',
    'Tân Lộc',
  ],
};

/** Tên đường gợi ý (sau sáp nhập — không còn theo quận) */
export const CAN_THO_STREETS = [
  'Đường 3/2',
  'Mậu Thân',
  'Nguyễn Văn Cừ',
  'Nguyễn Văn Cừ nối dài',
  'Trần Hưng Đạo',
  'Hai Bà Trưng',
  'Ngô Gia Tự',
  'Lý Tự Trọng',
  'Nguyễn Trãi',
  'Phan Đình Phùng',
  'Cách Mạng Tháng 8',
  'Hoàng Văn Thụ',
  'Trần Văn Khéo',
  'Nguyễn Việt Hồng',
  'Võ Văn Kiệt',
  'Trần Phú',
  'Lê Lợi',
  'Nguyễn Đình Chiểu',
  '30 Tháng 4',
  'Nguyễn Thị Định',
  'Nguyễn Văn Linh',
  'Trần Hoàng Na',
  'Lê Hồng Phong',
  'Bùi Hữu Nghĩa',
  'Võ Nguyên Giáp',
  'Quốc lộ 1A',
  'Quốc lộ 91',
  'Mai Chí Thọ',
  'Hậu Giang',
  'Châu Văn Liêm',
  'Tỉnh lộ 922',
  'Tỉnh lộ 923',
] as const;

/** @deprecated dùng CAN_THO_STREETS */
export const CAN_THO_STREETS_BY_DISTRICT: Record<(typeof CAN_THO_DISTRICTS)[number], string[]> = {
  'Ninh Kiều': [...CAN_THO_STREETS.slice(0, 18)],
  'Bình Thủy': [
    'Cách Mạng Tháng 8',
    'Nguyễn Thị Định',
    'Nguyễn Văn Linh',
    'Trần Hoàng Na',
    'Lê Hồng Phong',
    'Bùi Hữu Nghĩa',
    'Võ Nguyên Giáp',
    'Nguyễn Văn Cừ nối dài',
  ],
  'Cái Răng': [
    'Nguyễn Văn Cừ nối dài',
    'Võ Nguyên Giáp',
    'Quốc lộ 1A',
    'Mai Chí Thọ',
    'Hậu Giang',
    'Trần Hoàng Na',
    'Lê Hồng Phong',
    'Nguyễn Văn Linh',
  ],
  'Ô Môn': [
    'Quốc lộ 91',
    'Nguyễn Văn Cừ',
    'Tỉnh lộ 922',
    'Tỉnh lộ 923',
    'Châu Văn Liêm',
    'Mai Chí Thọ',
  ],
  'Thốt Nốt': [
    'Quốc lộ 91',
    'Tỉnh lộ 922',
    'Tỉnh lộ 923',
    'Nguyễn Văn Cừ',
    'Võ Văn Kiệt',
  ],
};

export const STREET_OTHER_VALUE = '__other__';

export function createListingId() {
  return `ul-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function defaultExpiresAt(from = new Date(), durationDays = 30) {
  const d = new Date(from);
  d.setDate(d.getDate() + durationDays);
  return d.toISOString().slice(0, 10);
}

/** Suy địa bàn từ chuỗi địa chỉ khi tin chưa lưu riêng ward/district. */
export function inferCanThoLocationFromAddress(address?: string | null) {
  const text = String(address || '');
  let district: (typeof CAN_THO_DISTRICTS)[number] | null = null;
  for (const name of CAN_THO_DISTRICTS) {
    if (text.includes(name)) {
      district = name;
      break;
    }
  }

  const wardPool = district
    ? [...CAN_THO_WARDS_BY_DISTRICT[district]]
    : Object.values(CAN_THO_WARDS_BY_DISTRICT).flat();
  wardPool.sort((a, b) => b.length - a.length);

  let ward: string | null = null;
  for (const name of wardPool) {
    if (text.includes(name)) {
      ward = name;
      break;
    }
  }

  return { district, ward };
}

/** Dòng địa điểm gọn cho thẻ danh sách (tránh “— · Cần Thơ”). */
export function formatListingPlaceLine(listing: {
  ward?: string;
  district?: string;
  address?: string;
}) {
  const ward = String(listing.ward || '').trim();
  const district = String(listing.district || '').trim();
  const hasWard = Boolean(ward && ward !== '—');
  const hasDistrict = Boolean(district && district !== '—' && district !== CAN_THO_PROVINCE);

  if (hasWard && hasDistrict) return `${ward} · ${district}`;
  if (hasWard) return ward;
  if (hasDistrict) return district;

  const inferred = inferCanThoLocationFromAddress(listing.address);
  if (inferred.ward && inferred.district) {
    return `${inferred.ward} · ${inferred.district}`;
  }
  if (inferred.district) return inferred.district;
  if (inferred.ward) return inferred.ward;

  const addr = String(listing.address || '').trim();
  if (!addr || addr === '—') return CAN_THO_PROVINCE;
  const parts = addr
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => !/^(TP\.?\s*)?Cần Thơ$/i.test(part));
  if (parts.length >= 2) return `${parts[parts.length - 2]} · ${parts[parts.length - 1]}`;
  return parts[0] || CAN_THO_PROVINCE;
}

/** Tin đăng trong N ngày gần nhất được coi là “vừa đăng” / badge “Mới”. */
export const LISTING_RECENT_POST_DAYS = 30;

function startOfLocalDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function parseListingDay(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (!Number.isFinite(d.getTime())) return null;
  return startOfLocalDay(d);
}

export function isListingExpired(
  listing: { expiresAt?: string; isExpired?: boolean },
  today = new Date(),
) {
  // Ưu tiên cờ do backend tính (expired_at < now) — tránh lệch khi expired_at = NULL
  if (typeof listing.isExpired === 'boolean') return listing.isExpired;
  const end = parseListingDay(listing.expiresAt);
  if (!end) return false;
  return end.getTime() < startOfLocalDay(today).getTime();
}

/** 0 = còn phòng, 1 = hết phòng (cơ sở nhiều khu), 2 = hết hạn */
export function listingAvailabilityRank(
  listing: { expiresAt?: string; isExpired?: boolean; isFull?: boolean },
  today = new Date(),
): 0 | 1 | 2 {
  if (isListingExpired(listing, today)) return 2;
  if (listing.isFull) return 1;
  return 0;
}

/**
 * So sánh để đẩy tin hết phòng rồi tin hết hạn xuống cuối danh sách
 * (còn phòng → hết phòng → hết hạn).
 * Dùng làm khóa sort đầu tiên: `rows.sort((a, b) => compareExpiredLast(a, b) || ...)`.
 */
export function compareExpiredLast(
  a: { expiresAt?: string; isExpired?: boolean; isFull?: boolean },
  b: { expiresAt?: string; isExpired?: boolean; isFull?: boolean },
  today = new Date(),
) {
  return listingAvailabilityRank(a, today) - listingAvailabilityRank(b, today);
}

/** Số ngày từ lúc đăng — dùng gần tiêu đề chi tiết tin. */
export function formatListingPostedAgo(
  listing: { postedAt?: string | null },
  now = new Date(),
): string {
  const posted = parseListingDay(listing.postedAt);
  if (!posted) return '';
  return formatRelativePosted(posted, now);
}

function formatRelativePosted(posted: Date, now: Date): string {
  const diffMs = startOfLocalDay(now).getTime() - posted.getTime();
  if (diffMs < 0) return 'Vừa đăng';
  const days = Math.floor(diffMs / 86_400_000);
  if (days <= 0) return 'Đăng hôm nay';
  if (days === 1) return 'Đăng 1 ngày trước';
  if (days < 30) return `Đăng ${days} ngày trước`;
  const months = Math.floor(days / 30);
  if (months < 12) return `Đăng ${months} tháng trước`;
  return `Đăng ${Math.floor(months / 12)} năm trước`;
}

/** "Cập nhật hôm nay / N ngày trước…" — mốc mới nhất trong ngày đăng, ngày làm mới/gia hạn và lần sửa gần nhất. */
export function formatListingUpdatedAgo(
  listing: { postedAt?: string | null; refreshedAt?: string | null; updatedAt?: string | null },
  now = new Date(),
): string {
  const days = [listing.postedAt, listing.refreshedAt, listing.updatedAt]
    .map((v) => parseListingDay(v))
    .filter((d): d is Date => d !== null);
  if (days.length === 0) return '';
  const latest = Math.max(...days.map((d) => d.getTime()));
  const diff = Math.floor((startOfLocalDay(now).getTime() - latest) / 86_400_000);
  if (diff <= 0) return 'Cập nhật hôm nay';
  if (diff === 1) return 'Cập nhật 1 ngày trước';
  if (diff < 30) return `Cập nhật ${diff} ngày trước`;
  const months = Math.floor(diff / 30);
  if (months < 12) return `Cập nhật ${months} tháng trước`;
  return `Cập nhật ${Math.floor(months / 12)} năm trước`;
}

/** Nhãn gần tiêu đề: hết hạn hoặc số ngày đã đăng. */
export function formatListingTitleTiming(
  listing: { postedAt?: string; expiresAt?: string },
  today = new Date(),
): { kind: 'expired' | 'posted'; text: string } {
  if (isListingExpired(listing, today)) {
    return { kind: 'expired', text: 'Tin hết hạn' };
  }
  const ago = formatListingPostedAgo(listing, today);
  return { kind: 'posted', text: ago || 'Vừa đăng' };
}

export function isListingRecentlyPosted(
  listing: { postedAt?: string },
  withinDays = LISTING_RECENT_POST_DAYS,
  today = new Date(),
) {
  const posted = parseListingDay(listing.postedAt);
  if (!posted) return false;
  const start = startOfLocalDay(today);
  const oldest = new Date(start);
  oldest.setDate(oldest.getDate() - Math.max(0, withinDays - 1));
  return posted.getTime() >= oldest.getTime() && posted.getTime() <= start.getTime();
}

export type ListingValidityKind = 'recent' | 'valid' | 'expired';

export function getListingValidityKind(
  listing: { postedAt?: string; expiresAt?: string },
  today = new Date(),
): ListingValidityKind {
  if (isListingExpired(listing, today)) return 'expired';
  if (isListingRecentlyPosted(listing, LISTING_RECENT_POST_DAYS, today)) return 'recent';
  return 'valid';
}

export const LISTING_VALIDITY_META: Record<
  ListingValidityKind,
  { label: string; className: string; imageClassName: string }
> = {
  recent: {
    label: 'Mới',
    className: 'bg-rose-500 text-white',
    imageClassName: 'bg-rose-500/95 text-white',
  },
  valid: {
    label: 'Còn hạn',
    className: 'bg-sky-100 text-sky-800',
    imageClassName: 'bg-sky-600/90 text-white',
  },
  expired: {
    label: 'Hết hạn',
    className: 'bg-slate-200 text-slate-600',
    imageClassName: 'bg-slate-700/90 text-white',
  },
};

export function posterTypeLabel(type: RoomListingPosterType | string) {
  if (type === 'moi_gioi') return 'Môi giới';
  if (type === 'chu_nha') return 'Chủ nhà';
  return 'Khách lẻ';
}

/** Tách số nhà / tên đường từ địa chỉ đã ghép (khi chưa lưu riêng). */
export function parseAddressParts(address: string) {
  const parts = address
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  let houseNumber = '';
  let street = '';
  if (parts[0]?.match(/^Số\s+/i)) {
    houseNumber = parts[0].replace(/^Số\s+/i, '').trim();
    street = parts[1] || '';
  } else if (parts[0]) {
    street = parts[0];
  }
  return { houseNumber, street };
}
