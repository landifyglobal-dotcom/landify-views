'use server';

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
import { MAX_ZONES_PER_LISTING, ZONES_DRAFT_FIELD, type ZoneDraft } from '@/lib/listing-zones';
import type { MyListingSort, MyListingView } from '@/lib/my-listings-query';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export type UserListingFormState = {
  error: string | null;
  message: string | null;
  listingId?: string | null;
  /** URL ảnh đã lưu (theo thứ tự) — để FE bỏ File local, tránh upload trùng */
  savedImageUrls?: string[];
};

const INITIAL: UserListingFormState = { error: null, message: null };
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

  const response = await fetch(`${API}${path}`, {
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

function asPosterType(raw: string): RoomListingPosterType {
  if (raw === 'moi_gioi') return 'moi_gioi';
  if (raw === 'dang_thue') return 'dang_thue';
  return 'chu_nha';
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

function parseZoneDrafts(formData: FormData): ZoneDraft[] {
  try {
    const rows: unknown = JSON.parse(asTrimmed(formData, ZONES_DRAFT_FIELD) || '[]');
    if (!Array.isArray(rows)) return [];
    return (rows as ZoneDraft[])
      .filter((row) => row && typeof row === 'object')
      .slice(0, MAX_ZONES_PER_LISTING);
  } catch {
    return [];
  }
}

/** Bật nhiều khu rồi tạo các khu giữ tạm trên form. Trả mô tả lỗi, null = xong. */
async function createZoneDrafts(listingId: string, zones: ZoneDraft[]): Promise<string | null> {
  const base = `/${encodeURIComponent(listingId)}`;
  const enabled = await apiJson(`${base}/zone-settings`, {
    method: 'PATCH',
    body: JSON.stringify({ isMultiZone: true }),
  });
  if (!enabled.ok) return `khu & phòng: ${enabled.error}`;

  const failed: string[] = [];
  for (const { generate, ...zone } of zones) {
    const res = await apiJson(`${base}/zones`, {
      method: 'POST',
      body: JSON.stringify({
        ...zone,
        ...(generate && generate.count > 0 ? { rooms: { generate } } : {}),
      }),
    });
    if (!res.ok) failed.push(`khu ${zone.code}: ${res.error}`);
  }
  return failed.length ? failed.join('; ') : null;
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

export type MyListingsQuery = {
  page?: number;
  limit?: number;
  search?: string;
  view?: MyListingView;
  roomTypeId?: number;
  sort?: MyListingSort;
};

export type MyListingsPage = {
  items: UserListing[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

/** Tin của tôi — phân trang và lọc ở server (tìm theo tiêu đề / mã, trạng thái, loại phòng, sắp xếp) */
export async function getMyUserListingsPage(query: MyListingsQuery = {}): Promise<MyListingsPage> {
  const page = Math.max(1, Math.trunc(query.page ?? 1) || 1);
  const limit = Math.min(100, Math.max(1, Math.trunc(query.limit ?? 10) || 10));
  const empty: MyListingsPage = { items: [], total: 0, page, limit, totalPages: 1 };

  const profile = await getMyProfile();
  if (!profile?.id) return empty;

  const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
  const search = query.search?.trim();
  if (search) qs.set('search', search);
  if (query.roomTypeId && Number.isFinite(query.roomTypeId)) qs.set('roomTypeId', String(query.roomTypeId));
  if (query.sort) qs.set('sort', query.sort);
  switch (query.view) {
    case 'active': // đã duyệt và còn hạn
      qs.set('status', 'approved');
      qs.set('validity', 'valid');
      break;
    case 'expired': // đã duyệt nhưng quá hạn
      qs.set('status', 'approved');
      qs.set('validity', 'expired');
      break;
    case 'pending':
    case 'rejected':
    case 'draft':
      qs.set('status', query.view);
      break;
    default:
      break;
  }

  const result = await apiJson<NestListingsPage>(`/mine?${qs.toString()}`);
  if (!result.ok) return empty;
  return {
    items: (result.data.items || []).map(mapNestListingToUserListing),
    total: Number(result.data.total) || 0,
    page: Number(result.data.page) || page,
    limit: Number(result.data.limit) || limit,
    totalPages: Math.max(1, Number(result.data.totalPages) || 1),
  };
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
  /** Hết phòng: nhiều khu không còn phòng trống, hoặc phòng lẻ đã cho thuê */
  isFull: boolean;
  isRented?: boolean;
  isMultiZone: boolean;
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
    const response = await fetch(`${API}/nearby?${qs}`, { cache: 'no-store' });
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
        isRented: row.isMultiZone !== true && row.isFull === true,
        isMultiZone: row.isMultiZone === true,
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
    const response = await fetch(`${API}/stats/market-price?${qs}`, { cache: 'no-store' });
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
      return { error: 'Cần ít nhất 1 ảnh (upload hoặc URL).', message: null };
    }
    // Chống bot: gửi tin đi duyệt cần token Turnstile (NestJS @TurnstileAction('dang-tin') kiểm tra).
    // Không verify ở Next — token chỉ dùng 1 lần, verify 2 nơi sẽ luôn lỗi timeout-or-duplicate.
    if (!asTrimmed(formData, TURNSTILE_FIELD)) return { error: TURNSTILE_MISSING_MESSAGE, message: null };
  } else if (!title && !existing?.title && price <= 0 && area <= 0 && !isMultiZone) {
    return { error: 'Nháp cần ít nhất tiêu đề hoặc giá/diện tích ở bước 1.', message: null };
  }

  const mediaKey =
    opts.mode === 'update' ? opts.listingId : `tmp-${profile.id}-${Date.now()}`;
  const saved = await saveListingImageFiles(uploadedFiles, profile.id, mediaKey);
  if (saved.error) {
    return { error: saved.error, message: null };
  }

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
      imageItems.push({ url: slot.url, priority: slot.priority });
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

  const payload = {
    ...(opts.mode === 'update' ? { id: opts.listingId } : {}),
    title: resolvedTitle,
    description: description || existing?.descriptionRich || existing?.description || resolvedTitle,
    price: price > 0 ? price : existing?.price || 0,
    area: area > 0 ? area : existing?.area || 0,
    roomTypeName: asTrimmed(formData, 'roomType') || existing?.roomType || 'Phòng đơn',
    postType: 'rent',
    posterType: asPosterType(asTrimmed(formData, 'posterType') || existing?.posterType || 'chu_nha'),
    address: resolvedAddress,
    latitude: asNumber(formData, 'lat', existing?.lat ?? CAN_THO_MAP_CENTER.lat),
    longitude: asNumber(formData, 'lng', existing?.lng ?? CAN_THO_MAP_CENTER.lng),
    contactName,
    contactPhone,
    status: toNestListingStatus(status),
    expiredAt: existing?.expiresAt || defaultExpiresAt(now, 30),
    // Nhiều khu: form không có ô cọc chung (nhập theo khu) → giữ nguyên giá trị đã lưu
    deposit: isMultiZone
      ? existing?.deposit ?? 0
      : asNumber(formData, 'deposit', existing?.deposit ?? 0),
    depositMonths: isMultiZone
      ? existing?.depositMonths ?? null
      : asNumber(formData, 'depositMonths') || null,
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
    bathrooms: asNumber(formData, 'bathrooms', existing?.bathrooms ?? 1) || 1,
    availableFrom: asTrimmed(formData, 'availableFrom') || existing?.availableFrom || postedAt,
    district: district || asTrimmed(formData, 'province') || existing?.district || 'Cần Thơ',
    ward: ward || existing?.ward || '—',
    wardId: Number.isFinite(Number(wardId)) && Number(wardId) > 0 ? Number(wardId) : undefined,
    street: street || existing?.street || undefined,
    roadNameId: roadNameId || undefined,
    houseNumber: houseNumber || existing?.houseNumber || undefined,
    floor: asTrimmed(formData, 'floor') || existing?.floor || undefined,
    mapPriority: mapPriority > 0 ? mapPriority : undefined,
    isNewlyBuilt: newlyBuilt || undefined,
    locationMismatch: locationMismatch || undefined,
    locationMismatchDetail: locationMismatch ? locationMismatchDetail || undefined : undefined,
    postedAt,
    nearby: existing?.nearby ?? [],
    reviewLinks:
      reviewParsed.links.length > 0 ? reviewParsed.links : existing?.reviewLinks || [],
    images: normalizedItems.map((item, index) => ({
      imageUrl: item.url,
      sortOrder: index,
      isPrimary: index === 0,
    })),
    amenityLabels: amenities.length > 0 ? amenities : existing?.amenities || [],
  };

  // Chỉ gửi tin đi duyệt mới kèm token; nháp được NestJS bỏ qua (skipIf: isDraftSave)
  const upsert = (body: object, submit: boolean) =>
    apiJson<NestListing>('/upsert-full', {
      method: 'POST',
      body: JSON.stringify(body),
      ...(submit ? { headers: turnstileForwardHeaders(asTrimmed(formData, TURNSTILE_FIELD)) } : {}),
    });

  // Khu chỉ tạo được khi tin đã tồn tại → có khu giữ tạm trên form thì lưu nháp, tạo khu, rồi mới gửi duyệt.
  // Làm trọn trong 1 action: lúc rời trang, trình duyệt không còn nhận được kết quả để gọi tiếp.
  const zoneDrafts = opts.mode === 'create' && isMultiZone ? parseZoneDrafts(formData) : [];
  const draftFirst = zoneDrafts.length > 0;

  let result = await upsert(
    draftFirst ? { ...payload, status: toNestListingStatus('draft') } : payload,
    !isDraft && !draftFirst,
  );
  if (!result.ok) {
    return { error: result.error, message: null };
  }

  let listing = mapNestListingToUserListing(result.data);

  if (draftFirst) {
    // Tin đã tồn tại: trả kèm listingId để lần bấm sau cập nhật tin này, không tạo tin trùng
    const keptAsDraft = (error: string): UserListingFormState => {
      revalidateListingPaths(listing.id);
      return { error, message: null, listingId: listing.id, savedImageUrls: listing.images || [] };
    };
    const zoneError = await createZoneDrafts(listing.id, zoneDrafts);
    if (zoneError) return keptAsDraft(`Tin đã lưu nháp nhưng chưa tạo được ${zoneError}`);
    if (!isDraft) {
      result = await upsert({ ...payload, id: listing.id }, true);
      if (!result.ok) {
        return keptAsDraft(`Tin và khu đã lưu nháp nhưng chưa gửi duyệt được: ${result.error}`);
      }
      listing = mapNestListingToUserListing(result.data);
    }
    revalidatePath('/maps');
  }

  revalidateListingPaths(listing.id);

  return {
    error: null,
    message:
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
  count: number;
};

export type ListingTopViewed = {
  listingId: string;
  title: string;
  views: number;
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
  };
  topListings: ListingTopViewed[];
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
      },
      topListings: Array.isArray(data.topListings) ? data.topListings : [],
    },
    error: null,
  };
}

export async function getListingRenewalDaysAction(): Promise<number> {
  const result = await apiJson<{ days?: number }>('/renewal-days', { auth: false });
  if (!result.ok) return 15;
  const days = Number(result.data.days);
  return Number.isFinite(days) && days >= 1 ? Math.trunc(days) : 15;
}

/** Chủ tin đánh dấu phòng lẻ đã cho thuê / còn trống. */
export async function setListingRentedAction(
  id: string,
  rented: boolean,
): Promise<{ error: string | null }> {
  const listingId = String(id || '').trim();
  if (!listingId) return { error: 'Thiếu mã tin đăng.' };
  const result = await apiJson(`/${encodeURIComponent(listingId)}/rented`, {
    method: 'PATCH',
    body: JSON.stringify({ rented }),
  });
  if (!result.ok) return { error: result.error };
  revalidateListingPaths(listingId);
  return { error: null };
}

export async function renewUserListingAction(formData: FormData) {
  const profile = await getMyProfile();
  if (!profile?.id) {
    redirect('/login');
  }
  const id = asTrimmed(formData, 'id');
  if (!id) return;
  await apiJson(`/${encodeURIComponent(id)}/renew`, { method: 'POST' });
  revalidateListingPaths(id);
}
