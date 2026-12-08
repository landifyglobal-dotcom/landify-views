'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { getMyProfile } from '@/app/actions/profile.actions';
import { getAmenityCatalogAction } from '@/app/actions/admin-amenities.actions';
import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { CAN_THO_MAP_CENTER } from '@/lib/sample-room-listings';
import type { RoomListingPosterType } from '@/lib/sample-room-listings';
import {
  MAX_IMAGES,
  normalizeReviewLink,
  type ListingReviewLink,
} from '@/lib/listing-media';
import { saveListingImageFiles } from '@/lib/listing-media.server';
import { isStoredMediaUrl, R2_ROOTS, storedMediaKey } from '@/lib/server/r2-storage';
import { TURNSTILE_MISSING_MESSAGE, turnstileForwardHeaders } from '@/lib/turnstile.server';
import { TURNSTILE_FIELD } from '@/lib/turnstile';
import {
  computeMapPriorityFromSpecials,
  isNewlyBuiltFromSpecials,
} from '@/lib/amenity-catalog';
import {
  defaultExpiresAt,
  getListingMapPriority,
  isNewlyBuiltListing,
  shouldShowBedrooms,
  shouldShowUnitDetails,
  type ListingImageItem,
  type UserListing,
  type UserListingStatus,
} from '@/lib/user-listings';
import {
  mapNestListingToSample,
  mapNestListingToUserListing,
  toNestListingStatus,
  type NestListing,
  type NestListingsPage,
} from '@/lib/nest-listings-map';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { normalizeRentalTerm, type RentalTermKey } from '@/lib/rental-terms';

export type UserListingFormState = {
  error: string | null;
  message: string | null;
  listingId?: string | null;
  /** URL ảnh đã lưu (theo thứ tự) — để FE bỏ File local, tránh upload trùng */
  savedImageUrls?: string[];
};

const INITIAL: UserListingFormState = { error: null, message: null };

/** Kết quả chống xoá tin đăng lại (NestJS trả kèm khi tin trùng tin vừa xoá / hết hạn) */
type RepostOutcome = {
  offense: number;
  points: number;
  outcome: 'ALLOW_WITH_PENALTY' | 'BLOCK_REPOST_PENALTY' | 'BLOCK_TEMP_BANNED';
  blocked: boolean;
  message: string;
  parentCode?: string | null;
  postingLockedUntil?: string | null;
};
const API = `${getNestApiBaseUrl()}/listings`;

function getAuthHeaders(json = true) {
  const accessToken = getAccessToken();
  if (!accessToken) return null;
  return {
    Authorization: `Bearer ${accessToken}`,
    ...(json ? { 'Content-Type': 'application/json' } : {}),
  };
}

async function shouldForceRelogin(response: Response) {
  if (response.status !== 401) return false;
  try {
    const payload = await response.clone().json();
    const msg = Array.isArray(payload?.message)
      ? String(payload.message[0] ?? '')
      : String(payload?.message ?? '');
    const normalized = msg.toLowerCase();
    return normalized.includes('access token expired') || normalized.includes('unauthorized');
  } catch {
    return true;
  }
}

function parseErrorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const msg = (payload as { message?: unknown }).message;
  if (Array.isArray(msg)) return String(msg[0] ?? fallback);
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

async function apiJson<T>(
  path: string,
  init?: RequestInit & { auth?: boolean },
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  const useAuth = init?.auth !== false;
  const headers = useAuth ? getAuthHeaders(true) : { 'Content-Type': 'application/json' };
  if (useAuth && !headers) {
    return { ok: false, error: 'Vui lòng đăng nhập lại.', status: 401 };
  }

  const response = await nestFetch(`${API}${path}`, {
    ...init,
    headers: {
      ...(headers || {}),
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });

  if (useAuth && (await shouldForceRelogin(response))) {
    clearAccessToken();
    redirect('/login');
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    return {
      ok: false,
      error: parseErrorMessage(payload, `Lỗi API (${response.status})`),
      status: response.status,
    };
  }

  return { ok: true, data: payload as T };
}

function asTrimmed(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

function asNumber(formData: FormData, key: string, fallback = 0) {
  const n = Number(asTrimmed(formData, key).replace(/,/g, ''));
  return Number.isFinite(n) ? n : fallback;
}

/** Số dương (mét) từ ô nhập — chấp nhận dấu phẩy thập phân; rỗng / không hợp lệ → undefined */
function positiveOrUndefined(raw: string): number | undefined {
  const n = Number(String(raw).replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : undefined;
}

/** Điều kiện thuê từ form (RentalTermsFields) → payload Nest; null = xoá điều kiện */
function rentalTermsFromForm(formData: FormData, existing?: UserListing | null) {
  const pick = (key: RentalTermKey) =>
    formData.has(key)
      ? normalizeRentalTerm(key, asTrimmed(formData, key))
      : (existing?.[key] ?? null);
  return {
    minLeaseMonths: pick('minLeaseMonths'),
    depositMonths: pick('depositMonths'),
    maxOccupants: pick('maxOccupants'),
  };
}

function privacyLevelFromForm(raw: string): 0 | 1 | 2 {
  return raw === '1' ? 1 : raw === '2' ? 2 : 0;
}

function asPosterType(raw: string): RoomListingPosterType {
  if (raw === 'moi_gioi') return 'moi_gioi';
  if (raw === 'dang_thue') return 'dang_thue';
  if (raw === 'chu_nha') return 'chu_nha';
  // Mặc định: Khách lẻ — backend tự gán theo vai trò tài khoản (chủ nhà / môi giới chỉ có sau khi xác thực)
  return 'khach';
}

function parseAmenities(formData: FormData): string[] {
  const selected = formData.getAll('amenities').map((v) => String(v).trim()).filter(Boolean);
  if (selected.length > 0) return Array.from(new Set(selected));
  return asTrimmed(formData, 'amenitiesText')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseImageUrls(formData: FormData): string[] {
  return formData
    .getAll('imageUrls')
    .map((v) => String(v).trim())
    .filter(Boolean)
    .slice(0, MAX_IMAGES);
}

function parsePriorityList(formData: FormData, key: string, length: number): number[] {
  const raw = formData.getAll(key).map((v) => Number(String(v).trim()));
  if (raw.length === length && raw.every((n) => Number.isFinite(n))) {
    return raw.map((n) => Math.trunc(n));
  }
  return Array.from({ length }, (_, i) => i);
}

type OrderedSlot =
  | { kind: 'file'; fileIndex: number; priority: number }
  | { kind: 'url'; url: string; priority: number };

function buildOrderedImageSlots(formData: FormData): OrderedSlot[] {
  const orderedRaw = asTrimmed(formData, 'imagesOrdered');
  if (orderedRaw) {
    try {
      const parsed = JSON.parse(orderedRaw) as Array<{
        priority: number;
        kind: 'file' | 'url';
        fileIndex: number;
        url: string | null;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .map((item) => {
            if (item.kind === 'file' && item.fileIndex >= 0) {
              return {
                kind: 'file' as const,
                fileIndex: item.fileIndex,
                priority: Number(item.priority) || 0,
              };
            }
            if (item.kind === 'url' && item.url) {
              return {
                kind: 'url' as const,
                url: item.url,
                priority: Number(item.priority) || 0,
              };
            }
            return null;
          })
          .filter((item): item is OrderedSlot => item != null)
          .sort((a, b) => a.priority - b.priority);
      }
    } catch {
      // fall through
    }
  }

  const files = collectImageFiles(formData);
  const urls = parseImageUrls(formData);
  const filePriorities = parsePriorityList(formData, 'imagePriorities', files.length);
  const urlPriorities = parsePriorityList(formData, 'imageUrlPriorities', urls.length);

  const slots: OrderedSlot[] = [
    ...files.map((_, fileIndex) => ({
      kind: 'file' as const,
      fileIndex,
      priority: filePriorities[fileIndex] ?? fileIndex,
    })),
    ...urls.map((url, i) => ({
      kind: 'url' as const,
      url,
      priority: urlPriorities[i] ?? files.length + i,
    })),
  ];
  return slots.sort((a, b) => a.priority - b.priority);
}

function parseReviewLinks(formData: FormData): { links: ListingReviewLink[]; error: string | null } {
  const raw = formData.getAll('reviewLinks').map((v) => String(v).trim()).filter(Boolean);
  const links: ListingReviewLink[] = [];
  for (const item of raw) {
    const normalized = normalizeReviewLink(item);
    if (!normalized) {
      return { links: [], error: `Link review không hợp lệ (chỉ TikTok/YouTube): ${item}` };
    }
    if (!links.some((l) => l.url === normalized.url)) {
      links.push(normalized);
    }
  }
  return { links: links.slice(0, 10), error: null };
}

function collectImageFiles(formData: FormData): File[] {
  return formData.getAll('imageFiles').filter((entry): entry is File => {
    if (!entry || typeof entry !== 'object') return false;
    const size = 'size' in entry ? Number((entry as { size?: number }).size) : 0;
    if (!Number.isFinite(size) || size <= 0) return false;
    if (typeof File !== 'undefined' && entry instanceof File) return true;
    return typeof (entry as Blob).arrayBuffer === 'function';
  }) as File[];
}

function revalidateListingPaths(listingId?: string | null) {
  revalidatePath('/dashboard/tin-dang');
  revalidatePath('/tin-dang-tro');
  if (listingId) {
    revalidatePath(`/dashboard/tin-dang/${listingId}`);
    revalidatePath(`/dashboard/tin-dang/${listingId}/edit`);
    revalidatePath(`/tin-dang-tro/${listingId}`);
  }
}

export async function getMyUserListings(): Promise<UserListing[]> {
  const profile = await getMyProfile();
  if (!profile?.id) return [];
  const result = await apiJson<NestListingsPage>(`/mine?limit=100`);
  if (!result.ok) return [];
  return (result.data.items || []).map(mapNestListingToUserListing);
}

export async function getMyUserListing(id: string): Promise<UserListing | null> {
  const profile = await getMyProfile();
  if (!profile?.id) return null;
  // Gửi token: API che số liên hệ với người lạ, chủ tin cần số đầy đủ để sửa tin
  // (thiếu token → số bị che → lưu tin sẽ ghi đè số thật bằng "0901******")
  const result = await apiJson<NestListing>(`/${encodeURIComponent(id)}`);
  if (!result.ok) return null;
  const listing = mapNestListingToUserListing(result.data);
  if (listing.ownerAccountId !== profile.id) return null;
  return listing;
}

export async function getPublicListings(opts?: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<UserListing[]> {
  const page = Math.max(1, opts?.page ?? 1);
  // Nest QueryListingsDto: @Max(100) — vượt → 400 và FE nhận mảng rỗng
  const limit = Math.min(100, Math.max(1, opts?.limit ?? 50));
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    status: 'approved',
    isActive: 'true',
    // Không lọc hạn: tin hết hạn vẫn tìm thấy được, backend đẩy xuống cuối
  });
  if (opts?.search?.trim()) qs.set('search', opts.search.trim());
  const result = await apiJson<NestListingsPage>(`?${qs.toString()}`, { auth: false });
  if (!result.ok) return [];
  return (result.data.items || [])
    .filter((row) => row.isActive !== false)
    .map(mapNestListingToUserListing)
    .filter((item) => item.status === 'active');
}

/** Tin đang hiển thị công khai của một người đăng (userId). */
export async function getPublicListingsByUser(
  userId: number | string,
  opts?: { page?: number; limit?: number },
): Promise<{ items: UserListing[]; total: number }> {
  const id = Number(userId);
  if (!Number.isFinite(id) || id <= 0) return { items: [], total: 0 };

  const page = Math.max(1, opts?.page ?? 1);
  const limit = Math.min(100, Math.max(1, opts?.limit ?? 50));
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    status: 'approved',
    isActive: 'true',
    // Không lọc hạn: tin hết hạn vẫn tìm thấy được, backend đẩy xuống cuối
    userId: String(id),
    sort: 'newest',
  });
  const result = await apiJson<NestListingsPage>(`?${qs.toString()}`, { auth: false });
  if (!result.ok) return { items: [], total: 0 };
  const items = (result.data.items || [])
    .filter((row) => row.isActive !== false)
    .map(mapNestListingToUserListing)
    .filter((item) => item.status === 'active');
  return {
    items,
    total: Number(result.data.total) || 0,
  };
}

/**
 * Tải nhiều trang tin approved đang hiển thị cho bản đồ (mặc định tối đa 2000).
 * Nest giới hạn 100/trang — gom tuần tự/song song các trang.
 */
export async function getPublicListingsForMap(opts?: {
  maxItems?: number;
}): Promise<UserListing[]> {
  const maxItems = Math.min(2000, Math.max(1, opts?.maxItems ?? 2000));
  const pageSize = 100;

  const publicQs = (page: number) =>
    new URLSearchParams({
      page: String(page),
      limit: String(pageSize),
      status: 'approved',
      isActive: 'true',
      sort: 'newest',
    });

  const first = await apiJson<NestListingsPage>(`?${publicQs(1).toString()}`, {
    auth: false,
  });
  if (!first.ok) return [];

  const mapPublic = (rows: NestListing[]) =>
    rows
      .filter((row) => row.isActive !== false)
      .map(mapNestListingToUserListing)
      .filter((item) => item.status === 'active');

  const firstItems = mapPublic(first.data.items || []);
  const totalPages = Math.max(1, Number(first.data.totalPages) || 1);
  const pagesNeeded = Math.min(totalPages, Math.ceil(maxItems / pageSize));

  if (pagesNeeded <= 1) {
    return firstItems.slice(0, maxItems);
  }

  const restPages = Array.from({ length: pagesNeeded - 1 }, (_, i) => i + 2);
  const restResults = await Promise.all(
    restPages.map(async (page) => {
      const result = await apiJson<NestListingsPage>(
        `?${publicQs(page).toString()}`,
        { auth: false },
      );
      if (!result.ok) return [] as UserListing[];
      return mapPublic(result.data.items || []);
    }),
  );

  return firstItems.concat(...restResults).slice(0, maxItems);
}

export async function getPublicListing(
  idOrCode: string,
  opts?: { countView?: boolean },
) {
  const key = String(idOrCode || '').trim();
  if (!key) return null;
  // Chỉ đếm khi page người dùng opt-in countView: true
  const countView = opts?.countView === true;
  const qs = countView ? '?countView=1' : '?countView=0';
  const result = await apiJson<NestListing>(
    `/${encodeURIComponent(key)}${qs}`,
    { auth: false },
  );
  if (!result.ok) return null;
  // Chưa duyệt / tạm ẩn → không công khai
  if (result.data.isActive === false) return null;
  const listing = mapNestListingToUserListing(result.data);
  if (listing.status !== 'active') return null;
  return mapNestListingToSample(result.data);
}

export async function getPublicListingBySlugCode(
  slug: string,
  code: string,
  opts?: { countView?: boolean },
) {
  const s = String(slug || '').trim();
  const c = String(code || '').trim();
  if (!s || !c) return null;
  const countView = opts?.countView === true;
  const qs = countView ? '?countView=1' : '?countView=0';
  const result = await apiJson<NestListing>(
    `/p/${encodeURIComponent(s)}/${encodeURIComponent(c)}${qs}`,
    { auth: false },
  );
  if (!result.ok) return null;
  if (result.data.isActive === false) return null;
  const listing = mapNestListingToUserListing(result.data);
  if (listing.status !== 'active') return null;
  return {
    sample: mapNestListingToSample(result.data),
    listing,
  };
}

export type NearbyListingItem = {
  id: string;
  code: string | null;
  slug: string | null;
  title: string;
  price: number;
  area: number;
  address: string | null;
  roomType: string | null;
  coverImage: string | null;
  postedAt: string | null;
  distanceKm: number;
  /** Tin hết hạn — API vẫn trả nhưng xếp cuối */
  isExpired: boolean;
  /** Cơ sở nhiều khu: đã có phòng nhưng không còn phòng trống */
  isFull: boolean;
  isMultiZone: boolean;
  /** Loại người đăng + đã xác minh — dựng nhãn môi giới trên thẻ */
  posterType?: string | null;
  isVerified?: boolean;
  /** Giá cao nhất giữa các khu / phòng (chỉ cơ sở nhiều khu) */
  priceMax?: number;
  totalRooms?: number;
  vacantRooms?: number;
};

/** Tin đăng công khai gần nhất trong bán kính (km) — dùng trang chi tiết. */
export async function getNearbyListingsAction(opts: {
  lat: number;
  lng: number;
  radiusKm?: number;
  limit?: number;
  excludeListingId?: string | number;
}): Promise<NearbyListingItem[]> {
  const lat = Number(opts.lat);
  const lng = Number(opts.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

  const qs = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radiusKm: String(Math.min(50, Math.max(0.2, Number(opts.radiusKm) || 3))),
    limit: String(Math.min(20, Math.max(1, Number(opts.limit) || 6))),
  });
  if (opts.excludeListingId != null && String(opts.excludeListingId).trim()) {
    qs.set('excludeListingId', String(opts.excludeListingId).trim());
  }

  try {
    const response = await nestFetch(`${API}/nearby?${qs}`, { cache: 'no-store' });
    if (!response.ok) return [];
    const data = (await response.json()) as {
      items?: Array<{
        id?: string | number;
        code?: string | null;
        slug?: string | null;
        title?: string | null;
        price?: number | null;
        area?: number | null;
        address?: string | null;
        roomType?: string | null;
        coverImage?: string | null;
        postedAt?: string | null;
        distanceKm?: number | null;
        isExpired?: boolean | null;
        isFull?: boolean | null;
        isMultiZone?: boolean | null;
        posterType?: string | null;
        isVerified?: boolean | null;
        priceMax?: number | null;
        totalRooms?: number | null;
        vacantRooms?: number | null;
      }>;
    };
    const optNum = (v: unknown) =>
      v != null && Number.isFinite(Number(v)) ? Number(v) : undefined;
    return (data.items || [])
      .map((row) => ({
        id: String(row.id ?? ''),
        code: row.code ? String(row.code) : null,
        slug: row.slug ? String(row.slug) : null,
        title: String(row.title || 'Tin đăng').trim(),
        price: Number(row.price) || 0,
        area: Number(row.area) || 0,
        address: row.address ? String(row.address).trim() : null,
        roomType: row.roomType ? String(row.roomType).trim() : null,
        coverImage: row.coverImage ? String(row.coverImage).trim() : null,
        postedAt: row.postedAt ? String(row.postedAt).trim().slice(0, 10) : null,
        distanceKm: Number.isFinite(Number(row.distanceKm))
          ? Math.round(Number(row.distanceKm) * 100) / 100
          : 0,
        isExpired: row.isExpired === true,
        isFull: row.isFull === true,
        isMultiZone: row.isMultiZone === true,
        posterType: row.posterType ? String(row.posterType) : null,
        isVerified: row.isVerified === true,
        ...(row.isMultiZone === true
          ? {
              priceMax: optNum(row.priceMax),
              totalRooms: optNum(row.totalRooms),
              vacantRooms: optNum(row.vacantRooms),
            }
          : {}),
      }))
      .filter((item) => item.id);
  } catch {
    return [];
  }
}

export type MarketPriceGroup = {
  groupId: string | null;
  groupLabel: string;
  listingCount: number;
  avgPrice: number;
  medianPrice: number;
  minPrice: number;
  maxPrice: number;
};

export type MarketPriceStats = {
  groupBy: 'roomType' | 'ward' | 'road';
  scope: {
    wardId: number | null;
    districtId: number | null;
    roomTypeId: number | null;
    roadNameId: number | null;
  };
  groups: MarketPriceGroup[];
};

/** Thống kê giá thị trường — nhóm theo loại phòng, phường/xã hoặc cung đường. */
export async function getMarketPriceStatsAction(opts: {
  groupBy: 'roomType' | 'ward' | 'road';
  wardId?: string | number | null;
  wardName?: string | null;
  districtId?: string | number | null;
  roomTypeId?: string | number | null;
  roadNameId?: string | number | null;
  excludeListingId?: string | number | null;
}): Promise<MarketPriceStats | null> {
  const qs = new URLSearchParams({ groupBy: opts.groupBy });
  if (opts.wardId != null && String(opts.wardId).trim()) {
    qs.set('wardId', String(opts.wardId).trim());
  }
  if (opts.wardName != null && String(opts.wardName).trim()) {
    qs.set('wardName', String(opts.wardName).trim());
  }
  if (opts.districtId != null && String(opts.districtId).trim()) {
    qs.set('districtId', String(opts.districtId).trim());
  }
  if (opts.roomTypeId != null && String(opts.roomTypeId).trim()) {
    qs.set('roomTypeId', String(opts.roomTypeId).trim());
  }
  if (opts.roadNameId != null && String(opts.roadNameId).trim()) {
    qs.set('roadNameId', String(opts.roadNameId).trim());
  }
  if (opts.excludeListingId != null && String(opts.excludeListingId).trim()) {
    qs.set('excludeListingId', String(opts.excludeListingId).trim());
  }

  try {
    const response = await nestFetch(`${API}/stats/market-price?${qs}`, { cache: 'no-store' });
    if (!response.ok) return null;
    const data = (await response.json()) as MarketPriceStats;
    if (!data || !Array.isArray(data.groups)) return null;
    return data;
  } catch {
    return null;
  }
}

export async function createUserListingAction(
  _prev: UserListingFormState = INITIAL,
  formData: FormData,
): Promise<UserListingFormState> {
  return saveUserListingFromForm(formData, { mode: 'create' });
}

export async function updateUserListingAction(
  _prev: UserListingFormState = INITIAL,
  formData: FormData,
): Promise<UserListingFormState> {
  const id = asTrimmed(formData, 'id');
  if (!id) return { error: 'Thiếu mã tin đăng.', message: null };
  return saveUserListingFromForm(formData, { mode: 'update', listingId: id });
}

async function saveUserListingFromForm(
  formData: FormData,
  opts: { mode: 'create' } | { mode: 'update'; listingId: string },
): Promise<UserListingFormState> {
  const profile = await getMyProfile();
  if (!profile?.id) {
    return { error: 'Vui lòng đăng nhập lại.', message: null };
  }

  let existing: UserListing | null = null;
  if (opts.mode === 'update') {
    existing = await getMyUserListing(opts.listingId);
    if (!existing) {
      return { error: 'Không tìm thấy tin đăng hoặc bạn không có quyền sửa.', message: null };
    }
  }

  const title = asTrimmed(formData, 'title');
  const address = asTrimmed(formData, 'address');
  const district = asTrimmed(formData, 'district');
  const ward = asTrimmed(formData, 'ward');
  const street = asTrimmed(formData, 'street');
  const houseNumber = asTrimmed(formData, 'houseNumber');
  const wardIdRaw = asTrimmed(formData, 'wardId');
  const wardId =
    wardIdRaw && /^\d+$/.test(wardIdRaw) ? Number(wardIdRaw) : existing?.wardId ? Number(existing.wardId) : undefined;
  const roadNameIdRaw = asTrimmed(formData, 'roadNameId');
  const roadNameId =
    roadNameIdRaw && /^\d+$/.test(roadNameIdRaw)
      ? roadNameIdRaw
      : existing?.roadNameId && /^\d+$/.test(String(existing.roadNameId))
        ? String(existing.roadNameId)
        : undefined;
  const locationMismatch = asTrimmed(formData, 'locationMismatch') === '1';
  let locationMismatchDetail: Record<string, unknown> | null = null;
  if (locationMismatch) {
    const rawDetail = asTrimmed(formData, 'locationMismatchDetail');
    if (rawDetail) {
      try {
        const parsed = JSON.parse(rawDetail) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          locationMismatchDetail = parsed as Record<string, unknown>;
        }
      } catch {
        locationMismatchDetail = { note: 'invalid_json' };
      }
    }
  }
  const description = asTrimmed(formData, 'description');
  const contactName = asTrimmed(formData, 'contactName') || profile.fullname || 'Chủ tin';
  const contactPhone = asTrimmed(formData, 'contactPhone') || profile.phone || '';
  const price = asNumber(formData, 'price');
  const area = asNumber(formData, 'area');
  const uploadedFiles = collectImageFiles(formData);
  const orderedSlots = buildOrderedImageSlots(formData);
  const reviewParsed = parseReviewLinks(formData);
  if (reviewParsed.error) {
    return { error: reviewParsed.error, message: null };
  }
  // Form gửi phần media → video / link review rỗng = người đăng đã gỡ; không gửi → giữ giá trị cũ
  const mediaFieldsSent = asTrimmed(formData, 'mediaFieldsSent') === '1';
  const videoUrl = asTrimmed(formData, 'videoUrl');
  // Chỉ nhận video đã tải lên Landify (R2 tindang/) — link YouTube / TikTok đi qua reviewLinks
  if (videoUrl && !isStoredMediaUrl(videoUrl, R2_ROOTS.TIN_DANG) && videoUrl !== existing?.videoUrl) {
    return { error: 'Video không hợp lệ — hãy tải video lên lại.', message: null };
  }

  const statusRaw = asTrimmed(formData, 'status');
  const isDraft = statusRaw === 'draft';
  // Cơ sở nhiều khu: giá / DT / loại phòng nhập theo từng khu (backend tự tổng hợp lên tin)
  const isMultiZone = asTrimmed(formData, 'isMultiZone') === '1';

  if (!isDraft) {
    if (!title) return { error: 'Vui lòng nhập tiêu đề tin.', message: null };
    if (!address) return { error: 'Vui lòng nhập địa chỉ.', message: null };
    if (!ward) return { error: 'Vui lòng chọn phường/xã.', message: null };
    if (!street) return { error: 'Vui lòng chọn hoặc nhập tên đường.', message: null };
    if (!isMultiZone && price <= 0) return { error: 'Giá thuê phải lớn hơn 0.', message: null };
    if (!isMultiZone && area <= 0) return { error: 'Diện tích phải lớn hơn 0.', message: null };
    if (orderedSlots.length < 1) {
      return { error: 'Cần ít nhất 1 ảnh — nhấn “+ Thêm ảnh” để tải ảnh lên.', message: null };
    }
    // Chống bot: gửi tin đi duyệt cần token Turnstile (NestJS @TurnstileAction('dang-tin') kiểm tra).
    // Không verify ở Next — token chỉ dùng 1 lần, verify 2 nơi sẽ luôn lỗi timeout-or-duplicate.
    if (!asTrimmed(formData, TURNSTILE_FIELD)) return { error: TURNSTILE_MISSING_MESSAGE, message: null };
  } else if (!title && !existing?.title && price <= 0 && area <= 0 && !isMultiZone) {
    return { error: 'Nháp cần ít nhất tiêu đề hoặc giá/diện tích ở bước 1.', message: null };
  }

  const saved = await saveListingImageFiles(uploadedFiles);
  if (saved.error) {
    return { error: saved.error, message: null };
  }

  const existingImageUrls = new Set(
    [...(existing?.images ?? []), ...(existing?.imageItems ?? []).map((i) => i.url)].map((u) => String(u).trim()),
  );
  const imageItems: ListingImageItem[] = [];
  for (const slot of orderedSlots) {
    if (slot.kind === 'file') {
      const url = saved.urls[slot.fileIndex];
      if (!url) {
        return {
          error: 'Không lưu được ảnh vừa tải lên — thử lại với file jpg/png/webp dưới 5MB.',
          message: null,
        };
      }
      imageItems.push({ url, priority: slot.priority });
    } else if (slot.url) {
      // Ảnh phải tải lên qua Landify (R2 tindang/); ảnh cũ đã có trên tin được giữ nguyên
      const url = slot.url.trim();
      if (!isStoredMediaUrl(url, R2_ROOTS.TIN_DANG) && !existingImageUrls.has(url)) {
        return { error: 'Ảnh không hợp lệ — chỉ dùng ảnh tải lên từ máy (không dán link ảnh ngoài).', message: null };
      }
      imageItems.push({ url, priority: slot.priority });
    }
  }

  imageItems.sort((a, b) => a.priority - b.priority);
  const dedupedItems: ListingImageItem[] = [];
  const seenUrls = new Set<string>();
  for (const item of imageItems) {
    const url = String(item.url || '').trim();
    if (!url || seenUrls.has(url)) continue;
    seenUrls.add(url);
    dedupedItems.push({ url, priority: dedupedItems.length });
  }
  let normalizedItems = dedupedItems.slice(0, MAX_IMAGES).map((item, index) => ({
    url: item.url,
    priority: index,
  }));

  if (normalizedItems.length < 1) {
    if (isDraft && existing?.imageItems?.length) {
      normalizedItems = existing.imageItems.map((item, index) => ({
        url: item.url,
        priority: index,
      }));
    } else if (isDraft && existing?.images?.length) {
      normalizedItems = existing.images.map((url, index) => ({ url, priority: index }));
    } else if (!isDraft) {
      return { error: 'Cần ít nhất 1 ảnh hợp lệ.', message: null };
    }
  }

  const now = new Date();
  // Chủ tin chỉ được lưu nháp hoặc gửi duyệt (NestJS từ chối mọi trạng thái khác)
  const status: UserListingStatus = isDraft ? 'draft' : 'pending';

  const amenities = parseAmenities(formData);
  const catalog = await getAmenityCatalogAction();
  const newlyBuilt =
    isNewlyBuiltFromSpecials(amenities, catalog.specials) ||
    isNewlyBuiltListing({ amenities });
  const mapPriority = Math.max(
    computeMapPriorityFromSpecials(amenities, catalog.specials, { isNewlyBuilt: newlyBuilt }),
    getListingMapPriority({ amenities, isNewlyBuilt: newlyBuilt }),
  );
  const postedAt = existing?.postedAt || now.toISOString().slice(0, 10);

  const resolvedTitle = title || existing?.title || 'Tin nháp chưa đặt tiêu đề';
  const resolvedAddress =
    address ||
    existing?.address ||
    [houseNumber, street, ward, 'Cần Thơ'].filter(Boolean).join(', ') ||
    '—';

  const showUnitDetails = shouldShowUnitDetails({
    roomType: asTrimmed(formData, 'roomType') || existing?.roomType,
    isMultiZone,
  });

  const existingImageIds = new Map<string, string>();
  for (const item of existing?.imageItems ?? []) {
    if (item.id) existingImageIds.set(item.url.trim(), item.id);
  }
  const imageRefs: Array<{ imageId: string } | { key: string }> = [];
  for (const item of normalizedItems) {
    const imageId = existingImageIds.get(item.url.trim());
    if (imageId) {
      imageRefs.push({ imageId });
      continue;
    }
    const key = storedMediaKey(item.url, R2_ROOTS.TIN_DANG);
    if (!key) {
      return { error: 'Ảnh chưa được tải lên kho lưu trữ — hãy tải ảnh lên lại.', message: null };
    }
    imageRefs.push({ key });
  }
  let videoField: { videoKey?: string | null } = {};
  if (mediaFieldsSent && videoUrl !== (existing?.videoUrl || '')) {
    if (!videoUrl) {
      videoField = { videoKey: null };
    } else {
      const key = storedMediaKey(videoUrl, R2_ROOTS.TIN_DANG);
      if (!key) return { error: 'Video không hợp lệ — hãy tải video lên lại.', message: null };
      videoField = { videoKey: key };
    }
  }

  const payload = {
    ...(opts.mode === 'update' ? { id: opts.listingId } : {}),
    title: resolvedTitle,
    description: description || existing?.descriptionRich || existing?.description || resolvedTitle,
    price: price > 0 ? price : existing?.price || 0,
    area: area > 0 ? area : existing?.area || 0,
    roomTypeName: asTrimmed(formData, 'roomType') || existing?.roomType || 'Phòng đơn',
    postType: 'rent',
    posterType: asPosterType(asTrimmed(formData, 'posterType') || existing?.posterType || 'khach'),
    address: resolvedAddress,
    latitude: asNumber(formData, 'lat', existing?.lat ?? CAN_THO_MAP_CENTER.lat),
    longitude: asNumber(formData, 'lng', existing?.lng ?? CAN_THO_MAP_CENTER.lng),
    contactName,
    contactPhone,
    status: toNestListingStatus(status),
    expiredAt: existing?.expiresAt || defaultExpiresAt(now, 30),
    deposit: asNumber(formData, 'deposit', existing?.deposit ?? 0),
    electricityPrice: asNumber(formData, 'electricPrice', existing?.electricPrice ?? 3500),
    waterPrice: asNumber(formData, 'waterPrice', existing?.waterPrice ?? 20000),
    serviceFee: asNumber(formData, 'serviceFee', existing?.serviceFee ?? 0),
    // null để xóa giá trị cũ khi đổi từ "Nguyên căn" sang loại khác
    bedrooms: shouldShowBedrooms({
      roomType: asTrimmed(formData, 'roomType') || existing?.roomType,
      isMultiZone,
    })
      ? asNumber(formData, 'bedrooms', existing?.bedrooms ?? 1) || 1
      : null,
    // WC / Tầng chỉ cho Studio · Nguyên căn · Căn hộ mini — loại khác: null / bỏ để xoá giá trị cũ
    bathrooms: showUnitDetails ? asNumber(formData, 'bathrooms', existing?.bathrooms ?? 1) || 1 : null,
    // Điều kiện thuê: form luôn gửi field ('' = xoá); không có field → giữ giá trị cũ
    ...rentalTermsFromForm(formData, existing),
    availableFrom: asTrimmed(formData, 'availableFrom') || existing?.availableFrom || postedAt,
    district: district || asTrimmed(formData, 'province') || existing?.district || 'Cần Thơ',
    ward: ward || existing?.ward || '—',
    wardId: Number.isFinite(Number(wardId)) && Number(wardId) > 0 ? Number(wardId) : undefined,
    street: street || existing?.street || undefined,
    roadNameId: roadNameId || undefined,
    houseNumber: houseNumber || existing?.houseNumber || undefined,
    // Mã phòng: form luôn gửi ('' = xoá); không có field → giữ giá trị cũ
    roomCode: formData.has('roomCode') ? asTrimmed(formData, 'roomCode') || undefined : existing?.roomCode,
    floor: showUnitDetails ? asTrimmed(formData, 'floor') || existing?.floor || undefined : undefined,
    // Kích thước (m) — form luôn gửi field ('' = xoá); không có field (tin nhiều khu) → giữ giá trị cũ
    roomLength: formData.has('roomLength')
      ? positiveOrUndefined(asTrimmed(formData, 'roomLength'))
      : existing?.roomLength,
    roomWidth: formData.has('roomWidth')
      ? positiveOrUndefined(asTrimmed(formData, 'roomWidth'))
      : existing?.roomWidth,
    roomArea: formData.has('roomArea')
      ? positiveOrUndefined(asTrimmed(formData, 'roomArea'))
      : existing?.roomArea,
    mapPriority: mapPriority > 0 ? mapPriority : undefined,
    isNewlyBuilt: newlyBuilt || undefined,
    locationMismatch: locationMismatch || undefined,
    locationMismatchDetail: locationMismatch ? locationMismatchDetail || undefined : undefined,
    postedAt,
    nearby: existing?.nearby ?? [],
    reviewLinks: mediaFieldsSent
      ? reviewParsed.links
      : reviewParsed.links.length > 0
        ? reviewParsed.links
        : existing?.reviewLinks || [],
    // API không nhận URL: video mới gửi key R2; null = gỡ; không gửi = giữ video cũ
    ...videoField,
    // Ảnh cũ của tin → id; ảnh mới tải lên R2 → key. Thứ tự mảng = thứ tự hiển thị
    images: imageRefs,
    amenityLabels: amenities.length > 0 ? amenities : existing?.amenities || [],
    // Ẩn vị trí (0 / 1 / 2) — form luôn gửi; không có field → giữ mức cũ
    ...(formData.has('privacyLevel') ? { privacyLevel: privacyLevelFromForm(asTrimmed(formData, 'privacyLevel')) } : {}),
  };

  const result = await apiJson<NestListing & { repost?: RepostOutcome | null }>('/upsert-full', {
    method: 'POST',
    body: JSON.stringify(payload),
    // Chỉ gửi tin đi duyệt mới kèm token; nháp được NestJS bỏ qua (skipIf: isDraftSave)
    ...(isDraft ? {} : { headers: turnstileForwardHeaders(asTrimmed(formData, TURNSTILE_FIELD)) }),
  });
  if (!result.ok) {
    return { error: result.error, message: null };
  }

  const listing = mapNestListingToUserListing(result.data);
  revalidateListingPaths(listing.id);

  // Đăng lại tin vừa xoá / hết hạn (chống xoá tin đăng lại): tái phạm → tin bị từ chối, báo lỗi rõ ràng
  const repost = result.data.repost ?? null;
  if (repost?.blocked) {
    revalidatePath('/dashboard/uy-tin');
    return { error: repost.message, message: null, listingId: listing.id, savedImageUrls: listing.images || [] };
  }
  if (repost) revalidatePath('/dashboard/uy-tin');

  return {
    error: null,
    message: repost
      ? `Đã gửi tin đăng — chờ kiểm duyệt. ${repost.message}`
      :
      opts.mode === 'update'
        ? status === 'draft'
          ? 'Đã cập nhật và lưu nháp.'
          : 'Đã cập nhật tin đăng — chờ kiểm duyệt lại trước khi hiển thị công khai.'
        : status === 'draft'
          ? 'Đã lưu nháp tin đăng.'
          : 'Đã gửi tin đăng — chờ kiểm duyệt trước khi hiển thị công khai.',
    listingId: listing.id,
    savedImageUrls: listing.images || [],
  };
}

export async function deleteUserListingAction(formData: FormData) {
  const profile = await getMyProfile();
  if (!profile?.id) return;
  const id = asTrimmed(formData, 'id');
  if (!id) return;
  await apiJson(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
  revalidateListingPaths(id);
}

export async function deleteUserListingAndRedirectAction(formData: FormData) {
  const profile = await getMyProfile();
  if (!profile?.id) {
    redirect('/login');
  }
  const id = asTrimmed(formData, 'id');
  if (id) {
    await apiJson(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
    revalidateListingPaths(id);
  }
  redirect('/dashboard/tin-dang');
}

export type ListingEngagementSummary = {
  totalViews: number;
  totalViewsAllTime: number;
  totalInterest: number;
  totalInterestAllTime: number;
  totalListings: number;
  activeListings: number;
  prevViews: number;
  viewsDeltaPct: number;
  prevInterest: number;
  interestDeltaPct: number;
};

export type ListingEngagementSeriesPoint = {
  date: string;
  views: number;
  interest: number;
};

export type ListingEngagementBucket = {
  key?: string;
  label?: string;
  roomTypeId?: number | null;
  roomTypeName?: string;
  districtName?: string;
  wardName?: string;
  wardId?: string | null;
  count: number;
};

export type ListingTopViewed = {
  listingId: string;
  title: string;
  views: number;
  /** Chỉ có ở danh sách "tin mới nhất" */
  createdAt?: string;
};

export type MyListingEngagementStats = {
  timezone: string;
  from: string;
  to: string;
  days: number;
  summary: ListingEngagementSummary;
  series: ListingEngagementSeriesPoint[];
  views: {
    byRoomType: ListingEngagementBucket[];
    byPriceBand: ListingEngagementBucket[];
    byDistrict: ListingEngagementBucket[];
    /** Theo xã / phường */
    byWard: ListingEngagementBucket[];
  };
  topListings: ListingTopViewed[];
  /** Tin mới đăng nhất + lượt xem trong kỳ */
  latestListings: ListingTopViewed[];
};

const EMPTY_ENGAGEMENT_SUMMARY: ListingEngagementSummary = {
  totalViews: 0,
  totalViewsAllTime: 0,
  totalInterest: 0,
  totalInterestAllTime: 0,
  totalListings: 0,
  activeListings: 0,
  prevViews: 0,
  viewsDeltaPct: 0,
  prevInterest: 0,
  interestDeltaPct: 0,
};

/** Thống kê lượt xem / quan tâm / xu hướng tin đăng của người dùng đang đăng nhập. */
export async function getMyListingEngagementStatsAction(
  days = 30,
): Promise<{ stats: MyListingEngagementStats | null; error: string | null }> {
  const profile = await getMyProfile();
  if (!profile?.id) {
    return { stats: null, error: 'Vui lòng đăng nhập lại.' };
  }

  const safeDays = Math.min(365, Math.max(1, Math.trunc(Number(days) || 30)));
  const result = await apiJson<MyListingEngagementStats>(
    `/mine/stats/engagement?days=${safeDays}`,
  );
  if (!result.ok) {
    return { stats: null, error: result.error };
  }

  const data = result.data || ({} as MyListingEngagementStats);
  return {
    stats: {
      timezone: String(data.timezone || 'Asia/Ho_Chi_Minh'),
      from: String(data.from || ''),
      to: String(data.to || ''),
      days: Number(data.days) || safeDays,
      summary: { ...EMPTY_ENGAGEMENT_SUMMARY, ...(data.summary || {}) },
      series: Array.isArray(data.series) ? data.series : [],
      views: {
        byRoomType: data.views?.byRoomType || [],
        byPriceBand: data.views?.byPriceBand || [],
        byDistrict: data.views?.byDistrict || [],
        byWard: data.views?.byWard || [],
      },
      topListings: Array.isArray(data.topListings) ? data.topListings : [],
      latestListings: Array.isArray(data.latestListings) ? data.latestListings : [],
    },
    error: null,
  };
}

export type ListingRenewalConfig = {
  /** Số ngày cộng thêm mỗi lần gia hạn */
  days: number;
  /** Phí LAND trừ thẳng ví mỗi lần (0 = miễn phí) */
  priceLand: number;
  /** Chỉ cho gia hạn trong N ngày cuối trước khi tin hết hạn */
  windowDays: number;
};

export async function getListingRenewalConfigAction(): Promise<ListingRenewalConfig> {
  const fallback: ListingRenewalConfig = { days: 15, priceLand: 10, windowDays: 7 };
  const result = await apiJson<{ days?: number; priceLand?: number; windowDays?: number }>('/renewal-days', {
    auth: false,
  });
  if (!result.ok) return fallback;
  const days = Number(result.data.days);
  const price = Number(result.data.priceLand);
  const window = Number(result.data.windowDays);
  return {
    days: Number.isFinite(days) && days >= 1 ? Math.trunc(days) : fallback.days,
    priceLand: Number.isFinite(price) && price >= 0 ? Math.trunc(price) : fallback.priceLand,
    windowDays: Number.isFinite(window) && window >= 1 ? Math.trunc(window) : fallback.windowDays,
  };
}

export async function getListingRenewalDaysAction(): Promise<number> {
  return (await getListingRenewalConfigAction()).days;
}

/** Chủ tin gia hạn: cộng N ngày, trừ phí LAND trong ví. Kết quả báo trên trang danh sách (tô sáng tin vừa gia hạn). */
export async function renewUserListingAction(formData: FormData) {
  const profile = await getMyProfile();
  if (!profile?.id) {
    redirect('/login');
  }
  const id = asTrimmed(formData, 'id');
  if (!id) return;
  const code = asTrimmed(formData, 'code');
  const result = await apiJson<{ expiredAt?: string | null; extendDays?: number; chargedLand?: number; balance?: number | null }>(
    `/${encodeURIComponent(id)}/renew`,
    { method: 'POST' },
  );
  revalidateListingPaths(id);
  revalidatePath('/dashboard/billing');
  const focus = code ? `&ma=${encodeURIComponent(code)}` : '';
  if (!result.ok) {
    // Vd. không đủ LAND / hết suất trong gói → báo trên trang danh sách thay vì im lặng
    redirect(`/dashboard/tin-dang?loi=${encodeURIComponent(result.error)}${focus}`);
  }
  const r = result.data;
  const until = r.expiredAt ? new Date(r.expiredAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : null;
  const parts = [
    `Đã gia hạn tin${code ? ` ${code}` : ''} thêm ${Number(r.extendDays) || 0} ngày${until ? ` (đến ${until})` : ''}.`,
    Number(r.chargedLand) > 0
      ? `Đã trừ ${Number(r.chargedLand).toLocaleString('vi-VN')} LAND${
          r.balance != null ? `, số dư còn ${Number(r.balance).toLocaleString('vi-VN')} LAND` : ''
        }.`
      : '',
  ];
  redirect(`/dashboard/tin-dang?tb=${encodeURIComponent(parts.filter(Boolean).join(' '))}${focus}`);
}
