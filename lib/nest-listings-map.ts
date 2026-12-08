import { hasListingDescriptionFormat, stripListingDescription } from '@/lib/listing-description';
import type { RoomListingPosterType, SampleRoomListing } from '@/lib/sample-room-listings';
import type {
  ListingImageItem,
  UserListing,
  UserListingStatus,
} from '@/lib/user-listings';
import { inferCanThoLocationFromAddress } from '@/lib/user-listings';
import { CAN_THO_MAP_CENTER } from '@/lib/sample-room-listings';
import { normalizeListingSource } from '@/lib/listing-source';
import { listingHasVideo } from '@/lib/listing-media';
import { mapNestZoneFields } from '@/lib/listing-zones';
import { normalizeRentalTerm } from '@/lib/rental-terms';

export type NestListingImage = {
  id?: string;
  imageUrl?: string;
  isPrimary?: boolean;
  sortOrder?: number;
};

export type NestListingAmenityRow = {
  amenityId?: number;
  amenity?: { id?: number; name?: string } | null;
};

export type NestListingProperty = {
  deposit?: string | number | null;
  electricityPrice?: string | number | null;
  waterPrice?: string | number | null;
  serviceFee?: string | number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  maxOccupants?: number | null;
  minLeaseMonths?: number | null;
  /** NUMERIC → chuỗi, vd "1.5" */
  depositMonths?: string | number | null;
  furnitureStatus?: string | null;
  targetTenant?: string | null;
  genderRequirement?: string | null;
  hasLoft?: boolean | null;
  loftType?: string | null;
  studentsOnly?: boolean | null;
  allowsWorkers?: boolean | null;
  availableFrom?: string | null;
  videoUrl?: string | null;
  extraAttributes?: Record<string, unknown> | null;
};

export type NestListing = {
  id: string | number;
  code?: string;
  slug?: string;
  userId?: string | number;
  title?: string;
  description?: string | null;
  price?: string | number | null;
  area?: string | number | null;
  roomTypeId?: number | null;
  roomType?: { id?: number; name?: string } | null;
  postType?: string | null;
  posterType?: string | null;
  districtId?: number | string | null;
  address?: string | null;
  wardId?: number | string | null;
  roadNameId?: number | string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  /** Ẩn vị trí: gateway đã thay latitude / longitude / address bằng lớp công khai khi mức > 0 */
  privacyLevel?: number | null;
  privacyRadiusM?: number | null;
  /** Mức người đăng chọn (chỉ có trong dữ liệu của chủ tin) */
  requestedPrivacyLevel?: number | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactZalo?: string | null;
  /** Avatar chủ tin — gateway gắn từ users service */
  ownerAvatarUrl?: string | null;
  /** Mã định danh 20 ký tự của chủ tin */
  ownerPublicCode?: string | null;
  /** Cấp xác thực môi giới của chủ tin (0 / 1 / 2) */
  ownerBrokerLevel?: number | null;
  /** Số tin đang hiển thị của chủ tin */
  ownerListingCount?: number | null;
  status?: string | null;
  isActive?: boolean;
  rejectionReason?: string | null;
  isVerified?: boolean;
  /** GPS check-in tại phòng (gis database/043) */
  isLocationVerified?: boolean;
  locationVerifiedAt?: string | Date | null;
  vipLevel?: number | null;
  viewCount?: number | null;
  renewalCount?: number | null;
  /** Điểm chất lượng tin & uy tín người đăng (gis database/039) */
  qualityScore?: number | string | null;
  posterReputation?: number | string | null;
  approvedBy?: string | number | null;
  approvedAt?: string | Date | null;
  refreshedAt?: string | Date | null;
  expiredAt?: string | Date | null;
  /** Backend tính: expired_at < now */
  isExpired?: boolean | null;
  createdAt?: string | Date;
  updatedAt?: string | Date;
  /** user | scraped */
  source?: string | null;
  /** Xoá mềm: chủ tin đã xoá (chỉ API quản trị trả về) */
  deletedAt?: string | Date | null;
  deletedBy?: string | number | null;
  externalId?: string | null;
  sourceUrl?: string | null;
  scrapedAt?: string | Date | null;
  properties?: NestListingProperty | null;
  images?: NestListingImage[] | null;
  listingAmenities?: NestListingAmenityRow[] | null;
};

export type NestListingsPage = {
  items: NestListing[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

function asNumber(value: unknown, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function asIso(value: unknown, fallback?: string) {
  if (!value) return fallback || new Date().toISOString();
  if (value instanceof Date) return value.toISOString();
  const s = String(value);
  const d = new Date(s);
  return Number.isFinite(d.getTime()) ? d.toISOString() : fallback || s;
}

function asDateOnly(value: unknown, fallback: string) {
  const iso = asIso(value, fallback);
  return iso.slice(0, 10);
}

export function toNestListingStatus(status: UserListingStatus | string): string {
  if (status === 'active') return 'approved';
  return status;
}

export function fromNestListingStatus(status?: string | null): UserListingStatus {
  const s = String(status || 'pending').toLowerCase();
  if (s === 'approved') return 'active';
  if (s === 'draft' || s === 'pending' || s === 'rejected' || s === 'expired') {
    return s;
  }
  return 'pending';
}

function asPosterType(raw?: string | null): RoomListingPosterType {
  if (raw === 'moi_gioi' || raw === 'broker') return 'moi_gioi';
  if (raw === 'dang_thue') return 'dang_thue';
  if (raw === 'khach') return 'khach';
  // Chủ nhà chỉ khi tin đã được gắn nhãn sau xác thực giấy tờ; thiếu / không rõ → Khách lẻ
  if (raw === 'chu_nha') return 'chu_nha';
  return 'khach';
}

function readExtra(props?: NestListingProperty | null) {
  return (props?.extraAttributes && typeof props.extraAttributes === 'object'
    ? props.extraAttributes
    : {}) as Record<string, unknown>;
}

export function mapNestListingToUserListing(row: NestListing): UserListing {
  const props = row.properties || null;
  const extra = readExtra(props);
  const imagesSorted = [...(row.images || [])].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
  );
  const seenImageUrls = new Set<string>();
  const imageItems: ListingImageItem[] = [];
  for (const img of imagesSorted) {
    const url = String(img.imageUrl || '').trim();
    if (!url || seenImageUrls.has(url)) continue;
    seenImageUrls.add(url);
    imageItems.push({
      url,
      priority: imageItems.length,
      ...(img.id != null ? { id: String(img.id) } : {}),
    });
  }
  const images = imageItems.map((item) => item.url);

  const amenityLabelsFromExtra = Array.isArray(extra.amenityLabels)
    ? (extra.amenityLabels as unknown[]).map((x) => String(x).trim()).filter(Boolean)
    : [];
  const amenityLabelsFromJoin = (row.listingAmenities || [])
    .map((item) => String(item.amenity?.name || '').trim())
    .filter(Boolean);
  const amenities =
    amenityLabelsFromExtra.length > 0 ? amenityLabelsFromExtra : amenityLabelsFromJoin;

  const reviewLinks = Array.isArray(extra.reviewLinks)
    ? (extra.reviewLinks as Array<{ platform?: string; url?: string }>)
        .map((item) => ({
          platform: (item.platform === 'youtube' ? 'youtube' : 'tiktok') as
            | 'tiktok'
            | 'youtube',
          url: String(item.url || '').trim(),
        }))
        .filter((item) => item.url)
    : [];

  const nearby = Array.isArray(extra.nearby)
    ? (extra.nearby as unknown[]).map((x) => String(x).trim()).filter(Boolean)
    : [];

  const createdAt = asIso(row.createdAt);
  const postedAt =
    typeof extra.postedAt === 'string' && extra.postedAt
      ? String(extra.postedAt).slice(0, 10)
      : asDateOnly(row.createdAt, createdAt.slice(0, 10));

  const address = row.address?.trim() || '—';
  const inferredPlace = inferCanThoLocationFromAddress(address);
  const district = String(extra.district || inferredPlace.district || 'Cần Thơ');
  const ward = String(extra.ward || inferredPlace.ward || '—');
  const wardIdRaw = row.wardId ?? extra.wardId;
  const wardId =
    wardIdRaw != null && String(wardIdRaw).trim() !== ''
      ? String(wardIdRaw).trim()
      : undefined;
  const districtIdRaw = row.districtId ?? extra.districtId;
  const districtId =
    districtIdRaw != null && Number.isFinite(Number(districtIdRaw)) && Number(districtIdRaw) > 0
      ? Number(districtIdRaw)
      : undefined;
  const roomTypeId =
    row.roomTypeId != null && Number.isFinite(Number(row.roomTypeId)) && Number(row.roomTypeId) > 0
      ? Number(row.roomTypeId)
      : row.roomType?.id != null &&
          Number.isFinite(Number(row.roomType.id)) &&
          Number(row.roomType.id) > 0
        ? Number(row.roomType.id)
        : undefined;
  const roadNameIdRaw = row.roadNameId ?? extra.roadNameId;
  const roadNameId =
    roadNameIdRaw != null && /^\d+$/.test(String(roadNameIdRaw).trim())
      ? String(roadNameIdRaw).trim()
      : undefined;
  const roadName =
    (extra.street ? String(extra.street).trim() : '') ||
    undefined;

  const listing: UserListing = {
    id: String(row.id),
    code: row.code ? String(row.code) : undefined,
    slug: row.slug
      ? String(row.slug)
      : undefined,
    ownerAccountId: asNumber(row.userId),
    status: fromNestListingStatus(row.status),
    title: row.title?.trim() || 'Tin đăng',
    price: asNumber(row.price),
    area: asNumber(row.area),
    roomType: row.roomType?.name?.trim() || 'Phòng đơn',
    roomTypeId,
    district,
    districtId,
    ward,
    wardId,
    roadNameId,
    roadName,
    street: extra.street ? String(extra.street) : undefined,
    houseNumber: extra.houseNumber ? String(extra.houseNumber) : undefined,
    roomCode: extra.roomCode ? String(extra.roomCode) : undefined,
    address,
    lat: asNumber(row.latitude, CAN_THO_MAP_CENTER.lat),
    lng: asNumber(row.longitude, CAN_THO_MAP_CENTER.lng),
    ...privacyFields(row),
    amenities,
    isNewlyBuilt: Boolean(extra.isNewlyBuilt) || undefined,
    locationMismatch: Boolean(extra.locationMismatch) || undefined,
    locationMismatchDetail:
      extra.locationMismatchDetail &&
      typeof extra.locationMismatchDetail === 'object' &&
      !Array.isArray(extra.locationMismatchDetail)
        ? (extra.locationMismatchDetail as UserListing['locationMismatchDetail'])
        : undefined,
    mapPriority:
      extra.mapPriority != null && Number.isFinite(Number(extra.mapPriority))
        ? Number(extra.mapPriority)
        : undefined,
    deposit: asNumber(props?.deposit),
    electricPrice: asNumber(props?.electricityPrice, 3500),
    waterPrice: asNumber(props?.waterPrice, 20000),
    serviceFee: asNumber(props?.serviceFee),
    posterType: asPosterType(row.posterType),
    verifiedBroker: asPosterType(row.posterType) === 'moi_gioi' || Boolean(row.isVerified),
    locationVerified: row.isLocationVerified === true || undefined,
    locationVerifiedAt: row.isLocationVerified && row.locationVerifiedAt ? asIso(row.locationVerifiedAt) : null,
    description: stripListingDescription(row.description?.trim() || row.title?.trim() || ''),
    ...(hasListingDescriptionFormat(row.description) ? { descriptionRich: row.description!.trim() } : {}),
    images,
    coverImage: images[0],
    imageItems,
    reviewLinks,
    videoUrl: props?.videoUrl?.trim() || undefined,
    hasVideo: listingHasVideo({ videoUrl: props?.videoUrl, reviewLinks }),
    bedrooms: props?.bedrooms ?? undefined,
    bathrooms: props?.bathrooms ?? undefined,
    minLeaseMonths: normalizeRentalTerm('minLeaseMonths', props?.minLeaseMonths),
    depositMonths: normalizeRentalTerm('depositMonths', props?.depositMonths),
    maxOccupants: normalizeRentalTerm('maxOccupants', props?.maxOccupants),
    floor: extra.floor ? String(extra.floor) : undefined,
    roomLength: Number(extra.roomLength) > 0 ? Number(extra.roomLength) : undefined,
    roomWidth: Number(extra.roomWidth) > 0 ? Number(extra.roomWidth) : undefined,
    roomArea: Number(extra.roomArea) > 0 ? Number(extra.roomArea) : undefined,
    availableFrom: props?.availableFrom || postedAt,
    postedAt,
    expiresAt: row.expiredAt
      ? asDateOnly(row.expiredAt, postedAt)
      : postedAt,
    isExpired: typeof row.isExpired === 'boolean' ? row.isExpired : undefined,
    // Tin không thời hạn (gói miễn phí chủ nhà…) — không cần / không thể gia hạn
    noExpiry: !row.expiredAt,
    // Cơ sở nhiều khu: khu / phòng trống / giá cao nhất / chế độ hiển thị
    ...mapNestZoneFields(row as unknown as Record<string, unknown>),
    contactName: row.contactName?.trim() || 'Chủ tin',
    contactPhone: row.contactPhone?.trim() || '',
    contactAvatarUrl: row.ownerAvatarUrl?.trim() || null,
    ownerListingCount:
      row.ownerListingCount != null && Number.isFinite(Number(row.ownerListingCount))
        ? Math.max(0, Math.floor(Number(row.ownerListingCount)))
        : undefined,
    ownerPublicCode:
      typeof row.ownerPublicCode === 'string' && row.ownerPublicCode.trim().length === 20
        ? row.ownerPublicCode.trim()
        : null,
    ownerBrokerLevel:
      Number(row.ownerBrokerLevel) === 1 || Number(row.ownerBrokerLevel) === 2 ? Number(row.ownerBrokerLevel) : 0,
    renewalCount: Math.max(0, Math.floor(Number(row.renewalCount) || 0)),
    refreshedAt: row.refreshedAt ? asIso(row.refreshedAt) : null,
    qualityScore: Number.isFinite(Number(row.qualityScore)) ? Number(row.qualityScore) : 0,
    posterReputation: Number.isFinite(Number(row.posterReputation)) ? Number(row.posterReputation) : 50,
    nearby,
    listingSource: normalizeListingSource(row.source),
    externalId: row.externalId != null ? String(row.externalId) : null,
    sourceUrl: row.sourceUrl != null ? String(row.sourceUrl).trim() || null : null,
    scrapedAt: row.scrapedAt ? asIso(row.scrapedAt) : null,
    createdAt,
    updatedAt: asIso(row.updatedAt, createdAt),
  };

  return listing;
}

function privacyFields(row: NestListing): Pick<UserListing, 'privacyLevel' | 'privacyRadiusM' | 'locationPending' | 'requestedPrivacyLevel'> {
  const level = Number(row.privacyLevel);
  const privacyLevel = (level === 1 || level === 2 ? level : 0) as 0 | 1 | 2;
  const requested = Number(row.requestedPrivacyLevel);
  return {
    privacyLevel,
    privacyRadiusM: privacyLevel > 0 ? Number(row.privacyRadiusM) || 0 : 0,
    // Tin ẩn vị trí chưa tính xong ghim công khai → không có toạ độ (không dùng tâm thành phố)
    locationPending: privacyLevel > 0 && (row.latitude == null || row.latitude === ''),
    ...(row.requestedPrivacyLevel != null
      ? { requestedPrivacyLevel: (requested === 1 || requested === 2 ? requested : 0) as 0 | 1 | 2 }
      : {}),
  };
}

export function mapNestListingToSample(row: NestListing): SampleRoomListing {
  const mapped = mapNestListingToUserListing(row);
  const {
    status: _s,
    createdAt: _c,
    coverImage: _ci,
    imageItems: _ii,
    isNewlyBuilt: _nb,
    mapPriority: _mp,
    street: _st,
    houseNumber: _hn,
    roomCode: _rc,
    requestedPrivacyLevel: _rpl,
    locationMismatch: _lm,
    locationMismatchDetail: _lmd,
    listingSource: _ls,
    externalId: _eid,
    sourceUrl: _su,
    scrapedAt: _sa,
    ...sample
  } = mapped;
  return sample;
}
