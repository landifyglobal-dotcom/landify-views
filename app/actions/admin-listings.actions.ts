'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  mapNestListingToUserListing,
  toNestListingStatus,
  type NestListing,
  type NestListingsPage,
} from '@/lib/nest-listings-map';
import { LISTING_DELETED_FILTER, type UserListing, type UserListingStatus } from '@/lib/user-listings';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export type AdminListingFormState = {
  error: string | null;
  message: string | null;
};

export type AdminListingRow = UserListing & {
  /** Chủ tin đã xoá (xoá mềm) — tin ẩn với người dùng, dữ liệu giữ cho thống kê */
  deletedAt?: string | null;
  deletedBy?: string | null;
  code?: string;
  slug?: string;
  isActive?: boolean;
  rejectionReason?: string | null;
  contactZalo?: string | null;
  viewCount?: number;
  vipLevel?: number;
  renewalCount?: number;
  approvedBy?: number | null;
  approvedAt?: string | null;
  refreshedAt?: string | null;
  furnitureStatus?: string | null;
  maxOccupants?: number | null;
  targetTenant?: string | null;
  genderRequirement?: string | null;
  hasLoft?: boolean | null;
  loftType?: string | null;
  studentsOnly?: boolean | null;
  allowsWorkers?: boolean | null;
  videoUrl?: string | null;
};

export type AdminListingsQuery = {
  page?: number;
  limit?: number;
  status?: string;
  userId?: number;
  search?: string;
  sort?:
    | 'admin'
    | 'newest'
    | 'oldest'
    | 'expires_asc'
    | 'expires_desc'
    | 'price_asc'
    | 'price_desc';
  validity?: 'valid' | 'expired' | 'all';
  /** user | scraped — bắt buộc khi tách luồng admin */
  source?: 'user' | 'scraped';
  /** Mã website cào (batdongsan, chotot, …) */
  scrapeSite?: string;
};

export type AdminListingsResult = {
  items: AdminListingRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  error?: string | null;
};

export type AdminListingPoster = {
  userId: number;
  fullname: string;
  phone: string;
  listingCount: number;
  pendingCount: number;
  approvedCount: number;
  draftCount: number;
  rejectedCount: number;
  lastUpdatedAt: string | null;
  email?: string | null;
  /** Duyệt tin tự động (người đăng đã ký cam kết) */
  listingAutoApprove?: { enabled: boolean; grantedAt: string | null; note: string | null } | null;
};

/** Tổng toàn bộ tin theo trạng thái (không gồm tin đã xoá) + số tin người dùng đã xoá */
export type AdminListingTotals = {
  all: number;
  pending: number;
  approved: number;
  draft: number;
  rejected: number;
  expired: number;
  deleted: number;
};

export type AdminListingTodayStats = {
  date: string;
  timezone: string;
  /** Tin tạo trong ngày */
  all: number;
  pending: number;
  approved: number;
  draft: number;
  rejected: number;
  expired: number;
  /** Tổng toàn bộ — undefined nếu API cũ chưa trả */
  totals?: AdminListingTotals;
};

export type AdminListingReport = {
  id: string;
  listingId: string;
  reporterId: string;
  reason: string;
  description: string | null;
  status: string;
  handledBy: string | null;
  handledAt: string | null;
  resolutionNote: string | null;
  /** Mã phương án xử lý (user + admin cùng xem) */
  resolutionAction?: string | null;
  createdAt: string;
  listingTitle?: string | null;
  listingCode?: string | null;
  listingSlug?: string | null;
  listingIsActive?: boolean | null;
  listingOwnerId?: string | null;
  /** true = ACTIVE, false = đã chặn đăng nhập, null = chưa biết */
  listingOwnerIsActive?: boolean | null;
  reporterIsActive?: boolean | null;
};

export type AdminReportsQuery = {
  page?: number;
  limit?: number;
  status?: string;
  listingId?: string;
};

export type AdminReportsResult = {
  items: AdminListingReport[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  error?: string | null;
};

const EMPTY_TODAY_STATS: AdminListingTodayStats = {
  date: '',
  timezone: 'Asia/Ho_Chi_Minh',
  all: 0,
  pending: 0,
  approved: 0,
  draft: 0,
  rejected: 0,
  expired: 0,
};

const API = `${getNestApiBaseUrl()}/admin/listings`;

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
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  const headers = getAuthHeaders(true);
  if (!headers) {
    return { ok: false, error: 'Vui lòng đăng nhập lại.', status: 401 };
  }

  const response = await nestFetch(`${API}${path}`, {
    ...init,
    headers: {
      ...headers,
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });

  if (await shouldForceRelogin(response)) {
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

function revalidateAdminListingPaths(listingId?: string) {
  revalidatePath('/admin/listings');
  revalidatePath('/admin/listings-scraped');
  revalidatePath('/admin/listing-users');
  revalidatePath('/admin/reports');
  revalidatePath('/dashboard/tin-dang');
  revalidatePath('/tin-dang-tro');
  if (listingId) {
    revalidatePath(`/admin/listings/${listingId}`);
    revalidatePath(`/tin-dang-tro/${listingId}`);
    revalidatePath(`/dashboard/tin-dang/${listingId}`);
  }
}

function mapAdminReport(
  row: Record<string, unknown>,
  fallbackListingId?: string,
): AdminListingReport {
  const listing =
    row.listing && typeof row.listing === 'object'
      ? (row.listing as Record<string, unknown>)
      : null;

  return {
    id: String(row.id ?? ''),
    listingId: String(row.listingId ?? listing?.id ?? fallbackListingId ?? ''),
    reporterId: String(row.reporterId ?? ''),
    reason: String(row.reason ?? '').trim() || '—',
    description: row.description != null ? String(row.description) : null,
    status: String(row.status ?? 'pending').toLowerCase(),
    handledBy: row.handledBy != null ? String(row.handledBy) : null,
    handledAt: row.handledAt
      ? new Date(String(row.handledAt)).toISOString()
      : null,
    resolutionNote:
      row.resolutionNote != null ? String(row.resolutionNote) : null,
    resolutionAction:
      row.resolutionAction != null ? String(row.resolutionAction) : null,
    createdAt: row.createdAt
      ? new Date(String(row.createdAt)).toISOString()
      : new Date().toISOString(),
    listingTitle: listing?.title != null ? String(listing.title) : null,
    listingCode: listing?.code != null ? String(listing.code) : null,
    listingSlug: listing?.slug != null ? String(listing.slug) : null,
    listingIsActive:
      listing?.isActive == null ? null : Boolean(listing.isActive),
    listingOwnerId:
      listing?.userId != null ? String(listing.userId) : null,
    listingOwnerIsActive: null,
    reporterIsActive: null,
  };
}

async function enrichReportAccountStatus(
  items: AdminListingReport[],
): Promise<AdminListingReport[]> {
  if (items.length === 0) return items;
  const headers = getAuthHeaders(true);
  if (!headers) return items;

  const accountIds = [
    ...new Set(
      items
        .flatMap((item) => [item.listingOwnerId, item.reporterId])
        .map((id) => Number(id))
        .filter((id) => Number.isFinite(id) && id > 0),
    ),
  ];
  if (accountIds.length === 0) return items;

  const nestBase = getNestApiBaseUrl();
  const statusEntries = await Promise.all(
    accountIds.map(async (id) => {
      try {
        const res = await nestFetch(`${nestBase}/account/admin/users/${id}`, {
          headers,
          cache: 'no-store',
        });
        if (!res.ok) return [id, null] as const;
        const data = (await res.json()) as { status?: string };
        const active = String(data.status || '').toUpperCase() === 'ACTIVE';
        return [id, active] as const;
      } catch {
        return [id, null] as const;
      }
    }),
  );
  const statusMap = new Map<number, boolean | null>(statusEntries);

  return items.map((item) => {
    const ownerId = Number(item.listingOwnerId);
    const reporterId = Number(item.reporterId);
    return {
      ...item,
      listingOwnerIsActive: Number.isFinite(ownerId)
        ? (statusMap.get(ownerId) ?? null)
        : null,
      reporterIsActive: Number.isFinite(reporterId)
        ? (statusMap.get(reporterId) ?? null)
        : null,
    };
  });
}

function mapAdminListing(row: NestListing): AdminListingRow {
  const base = mapNestListingToUserListing(row);
  const props = row.properties || null;
  return {
    ...base,
    code: row.code ? String(row.code) : base.code,
    slug: row.slug ? String(row.slug) : base.slug,
    isActive: row.isActive !== false,
    rejectionReason: row.rejectionReason ? String(row.rejectionReason) : null,
    contactZalo: row.contactZalo ? String(row.contactZalo).trim() : null,
    viewCount: Number(row.viewCount) || 0,
    vipLevel: Number(row.vipLevel) || 0,
    renewalCount: Number(row.renewalCount) || 0,
    approvedBy:
      row.approvedBy != null && Number.isFinite(Number(row.approvedBy))
        ? Number(row.approvedBy)
        : null,
    approvedAt: row.approvedAt ? new Date(row.approvedAt).toISOString() : null,
    refreshedAt: row.refreshedAt ? new Date(row.refreshedAt).toISOString() : null,
    furnitureStatus: props?.furnitureStatus ? String(props.furnitureStatus) : null,
    maxOccupants:
      props?.maxOccupants != null && Number.isFinite(Number(props.maxOccupants))
        ? Number(props.maxOccupants)
        : null,
    targetTenant: props?.targetTenant ? String(props.targetTenant) : null,
    genderRequirement: props?.genderRequirement
      ? String(props.genderRequirement)
      : null,
    hasLoft: props?.hasLoft ?? null,
    loftType: props?.loftType ? String(props.loftType) : null,
    studentsOnly: props?.studentsOnly ?? null,
    allowsWorkers: props?.allowsWorkers ?? null,
    videoUrl: props?.videoUrl ? String(props.videoUrl).trim() : null,
    deletedAt: row.deletedAt ? new Date(row.deletedAt).toISOString() : null,
    deletedBy: row.deletedBy != null ? String(row.deletedBy) : null,
  };
}

function asTrimmed(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

export async function getAdminListingsAction(
  query: AdminListingsQuery = {},
): Promise<AdminListingsResult> {
  const page = Math.max(1, query.page ?? 1);
  const limit = Math.min(100, Math.max(1, query.limit ?? 20));
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });

  // Tin người dùng đã xoá (xoá mềm): mặc định ẩn ở mọi tab; chỉ tab riêng "deleted" mới liệt kê
  const status = query.status?.trim() ?? '';
  if (status === LISTING_DELETED_FILTER) {
    qs.set('deleted', 'only');
  } else {
    if (status) qs.set('status', status === 'active' ? 'approved' : status);
    qs.set('deleted', 'exclude');
  }
  if (query.userId && Number.isFinite(query.userId) && query.userId > 0) {
    qs.set('userId', String(query.userId));
  }
  if (query.search?.trim()) {
    qs.set('search', query.search.trim());
  }
  if (query.sort?.trim()) {
    qs.set('sort', query.sort.trim());
  } else {
    qs.set('sort', 'newest');
  }
  if (query.validity && query.validity !== 'all') {
    qs.set('validity', query.validity);
  }
  if (query.source === 'user' || query.source === 'scraped') {
    qs.set('source', query.source);
  }
  if (query.scrapeSite?.trim()) {
    qs.set('scrapeSite', query.scrapeSite.trim().toLowerCase());
  }

  const result = await apiJson<NestListingsPage>(`?${qs.toString()}`);
  if (!result.ok) {
    return {
      items: [],
      total: 0,
      page,
      limit,
      totalPages: 1,
      error: result.error,
    };
  }

  return {
    items: (result.data.items || []).map(mapAdminListing),
    total: result.data.total ?? 0,
    page: result.data.page ?? page,
    limit: result.data.limit ?? limit,
    totalPages: result.data.totalPages ?? 1,
    error: null,
  };
}

/** Tổng tin tạo trong ngày — có thể lọc theo nguồn (user | scraped) */
export async function getAdminListingTodayStatsAction(
  source?: 'user' | 'scraped',
): Promise<{
  stats: AdminListingTodayStats;
  error: string | null;
}> {
  const headers = getAuthHeaders(true);
  if (!headers) {
    return { stats: EMPTY_TODAY_STATS, error: 'Vui lòng đăng nhập lại.' };
  }

  const qs = new URLSearchParams();
  if (source) qs.set('source', source);
  const url = qs.toString() ? `${API}/stats/today?${qs}` : `${API}/stats/today`;

  const response = await nestFetch(url, {
    headers,
    cache: 'no-store',
  });

  if (await shouldForceRelogin(response)) {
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
      stats: EMPTY_TODAY_STATS,
      error: parseErrorMessage(payload, `Lỗi API (${response.status})`),
    };
  }

  const data = (payload || {}) as Partial<AdminListingTodayStats>;
  return {
    stats: {
      date: String(data.date || ''),
      timezone: String(data.timezone || 'Asia/Ho_Chi_Minh'),
      all: Number(data.all) || 0,
      pending: Number(data.pending) || 0,
      approved: Number(data.approved) || 0,
      draft: Number(data.draft) || 0,
      rejected: Number(data.rejected) || 0,
      expired: Number(data.expired) || 0,
      totals: data.totals
        ? {
            all: Number(data.totals.all) || 0,
            pending: Number(data.totals.pending) || 0,
            approved: Number(data.totals.approved) || 0,
            draft: Number(data.totals.draft) || 0,
            rejected: Number(data.totals.rejected) || 0,
            expired: Number(data.totals.expired) || 0,
            deleted: Number(data.totals.deleted) || 0,
          }
        : undefined,
    },
    error: null,
  };
}

export type AdminListingEngagementBucket = {
  key?: string;
  label?: string;
  count: number;
  roomTypeId?: number | null;
  roomTypeName?: string;
  districtId?: number | null;
  districtName?: string;
  posterType?: string;
};

export type AdminListingEngagementStats = {
  from: string;
  to: string;
  days: number;
  views: {
    total: number;
    byRoomType: AdminListingEngagementBucket[];
    byPriceBand: AdminListingEngagementBucket[];
    byAreaBand: AdminListingEngagementBucket[];
    byDistrict: AdminListingEngagementBucket[];
    byPosterType: AdminListingEngagementBucket[];
  };
  interest: {
    total: number;
    byRoomType: AdminListingEngagementBucket[];
    byPriceBand: AdminListingEngagementBucket[];
    byDistrict: AdminListingEngagementBucket[];
  };
};

const EMPTY_ENGAGEMENT: AdminListingEngagementStats = {
  from: '',
  to: '',
  days: 30,
  views: {
    total: 0,
    byRoomType: [],
    byPriceBand: [],
    byAreaBand: [],
    byDistrict: [],
    byPosterType: [],
  },
  interest: {
    total: 0,
    byRoomType: [],
    byPriceBand: [],
    byDistrict: [],
  },
};

/** Thống kê lượt xem / quan tâm theo loại phòng, khoảng giá, khu vực */
export async function getAdminListingEngagementStatsAction(
  days = 30,
): Promise<{ stats: AdminListingEngagementStats; error: string | null }> {
  const headers = getAuthHeaders(true);
  if (!headers) {
    return { stats: EMPTY_ENGAGEMENT, error: 'Vui lòng đăng nhập lại.' };
  }

  const qs = new URLSearchParams({ days: String(Math.min(365, Math.max(1, days))) });
  const response = await nestFetch(`${API}/stats/engagement?${qs.toString()}`, {
    headers,
    cache: 'no-store',
  });

  if (await shouldForceRelogin(response)) {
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
      stats: EMPTY_ENGAGEMENT,
      error: parseErrorMessage(payload, `Lỗi API (${response.status})`),
    };
  }

  const data = (payload || {}) as Partial<AdminListingEngagementStats>;
  return {
    stats: {
      from: String(data.from || ''),
      to: String(data.to || ''),
      days: Number(data.days) || days,
      views: {
        total: Number(data.views?.total) || 0,
        byRoomType: data.views?.byRoomType || [],
        byPriceBand: data.views?.byPriceBand || [],
        byAreaBand: data.views?.byAreaBand || [],
        byDistrict: data.views?.byDistrict || [],
        byPosterType: data.views?.byPosterType || [],
      },
      interest: {
        total: Number(data.interest?.total) || 0,
        byRoomType: data.interest?.byRoomType || [],
        byPriceBand: data.interest?.byPriceBand || [],
        byDistrict: data.interest?.byDistrict || [],
      },
    },
    error: null,
  };
}

export async function getAdminListingPostersAction(): Promise<{
  items: AdminListingPoster[];
  error: string | null;
}> {
  // Endpoint tách riêng khỏi /admin/listings/:id (Nest 11 nuốt path tĩnh "posters")
  const headers = getAuthHeaders(true);
  if (!headers) {
    return { items: [], error: 'Vui lòng đăng nhập lại.' };
  }

  const response = await nestFetch(`${getNestApiBaseUrl()}/admin/listing-users`, {
    headers,
    cache: 'no-store',
  });

  if (await shouldForceRelogin(response)) {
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
      items: [],
      error: parseErrorMessage(payload, `Lỗi API (${response.status})`),
    };
  }

  const rows = Array.isArray(payload) ? (payload as AdminListingPoster[]) : [];
  const baseItems = rows.map((row) => ({
    userId: Number(row.userId) || 0,
    fullname: '',
    phone: '',
    listingCount: Number(row.listingCount) || 0,
    pendingCount: Number(row.pendingCount) || 0,
    approvedCount: Number(row.approvedCount) || 0,
    draftCount: Number(row.draftCount) || 0,
    rejectedCount: Number(row.rejectedCount) || 0,
    lastUpdatedAt: row.lastUpdatedAt ? String(row.lastUpdatedAt) : null,
  }));

  const nestBase = getNestApiBaseUrl();
  const items = await Promise.all(
    baseItems.map(async (row) => {
      if (!row.userId) return row;
      try {
        const detailRes = await nestFetch(`${nestBase}/account/admin/users/${row.userId}`, {
          headers,
          cache: 'no-store',
        });
        if (!detailRes.ok) return row;
        const detail = (await detailRes.json()) as {
          fullname?: string;
          phone?: string | null;
          email?: string | null;
          listingAutoApprove?: AdminListingPoster['listingAutoApprove'];
        };
        return {
          ...row,
          fullname: String(detail.fullname ?? '').trim(),
          phone: detail.phone != null ? String(detail.phone).trim() : '',
          email: detail.email ?? null,
          listingAutoApprove: detail.listingAutoApprove ?? null,
        };
      } catch {
        return row;
      }
    }),
  );

  return { items, error: null };
}

export async function getAdminListingAction(
  id: string,
): Promise<{ ok: true; data: AdminListingRow } | { ok: false; error: string }> {
  const listingId = String(id || '').trim();
  if (!listingId) return { ok: false, error: 'Thiếu mã tin đăng.' };

  const result = await apiJson<NestListing>(`/${encodeURIComponent(listingId)}`);
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, data: mapAdminListing(result.data) };
}

/** Báo cáo gắn với tin đăng — GET /admin/listings/reports?listingId= */
export async function getAdminListingReportsAction(
  listingId: string,
): Promise<{
  items: AdminListingReport[];
  total: number;
  error: string | null;
}> {
  const id = String(listingId || '').trim();
  if (!id) {
    return { items: [], total: 0, error: 'Thiếu mã tin đăng.' };
  }

  const qs = new URLSearchParams({
    listingId: id,
    page: '1',
    limit: '50',
  });
  const result = await apiJson<{
    items?: Array<Record<string, unknown>>;
    total?: number;
  }>(`/reports?${qs.toString()}`);

  if (!result.ok) {
    return { items: [], total: 0, error: result.error };
  }

  const items = await enrichReportAccountStatus(
    (result.data.items || []).map((row) => mapAdminReport(row, id)),
  );

  return {
    items,
    total: Number(result.data.total) || items.length,
    error: null,
  };
}

/** Hàng đợi báo cáo toàn cục — GET /admin/listings/reports */
export async function getAdminReportsAction(
  query: AdminReportsQuery = {},
): Promise<AdminReportsResult> {
  const page = Math.max(1, Number(query.page) || 1);
  const limitRaw = Number(query.limit) || 20;
  const limit = [10, 20, 30, 50].includes(limitRaw) ? limitRaw : 20;
  const status = String(query.status || '').trim().toLowerCase();
  const listingId = String(query.listingId || '').trim();

  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (status) qs.set('status', status);
  if (listingId) qs.set('listingId', listingId);

  const result = await apiJson<{
    items?: Array<Record<string, unknown>>;
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
  }>(`/reports?${qs.toString()}`);

  if (!result.ok) {
    return {
      items: [],
      total: 0,
      page,
      limit,
      totalPages: 1,
      error: result.error,
    };
  }

  const items = await enrichReportAccountStatus(
    (result.data.items || []).map((row) => mapAdminReport(row)),
  );
  const total = Number(result.data.total) || items.length;
  const totalPages =
    Number(result.data.totalPages) || Math.ceil(total / limit) || 1;

  return {
    items,
    total,
    page: Number(result.data.page) || page,
    limit: Number(result.data.limit) || limit,
    totalPages,
    error: null,
  };
}

export async function approveAdminListingAction(
  formData: FormData,
): Promise<AdminListingFormState> {
  const id = asTrimmed(formData, 'id');
  if (!id) return { error: 'Thiếu mã tin đăng.', message: null };
  const result = await apiJson(`/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    body: JSON.stringify({ status: 'approved' }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAdminListingPaths(id);
  return { error: null, message: `Đã duyệt tin #${id}.` };
}

export async function rejectAdminListingAction(
  formData: FormData,
): Promise<AdminListingFormState> {
  const id = asTrimmed(formData, 'id');
  const rejectionReason = asTrimmed(formData, 'rejectionReason');
  if (!id) return { error: 'Thiếu mã tin đăng.', message: null };
  if (!rejectionReason) {
    return { error: 'Vui lòng nhập lý do từ chối.', message: null };
  }
  const result = await apiJson(`/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ rejectionReason }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAdminListingPaths(id);
  return { error: null, message: `Đã từ chối tin #${id}.` };
}

/** Khôi phục tin người dùng đã xoá — tin về dạng tạm ẩn (Inactive), admin bật lại nếu cần */
export async function restoreAdminListingAction(
  formData: FormData,
): Promise<AdminListingFormState> {
  const id = asTrimmed(formData, 'id');
  if (!id) return { error: 'Thiếu mã tin đăng.', message: null };
  const result = await apiJson(`/${encodeURIComponent(id)}/restore`, { method: 'POST' });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAdminListingPaths(id);
  return { error: null, message: `Đã khôi phục tin #${id} (đang tạm ẩn — bật Active để hiển thị lại).` };
}

/** Xoá VĨNH VIỄN (cascade lượt xem / lưu / báo cáo…) — chỉ admin */
export async function deleteAdminListingAction(
  formData: FormData,
): Promise<AdminListingFormState> {
  const id = asTrimmed(formData, 'id');
  if (!id) return { error: 'Thiếu mã tin đăng.', message: null };
  const result = await apiJson(`/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAdminListingPaths(id);
  return { error: null, message: `Đã xóa vĩnh viễn tin #${id}.` };
}

export async function setAdminListingStatusAction(
  formData: FormData,
): Promise<AdminListingFormState> {
  const id = asTrimmed(formData, 'id');
  const statusRaw = asTrimmed(formData, 'status') as UserListingStatus | string;
  if (!id) return { error: 'Thiếu mã tin đăng.', message: null };
  if (!statusRaw) return { error: 'Thiếu trạng thái.', message: null };
  const status = toNestListingStatus(statusRaw);
  const result = await apiJson(`/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAdminListingPaths(id);
  return { error: null, message: `Đã cập nhật trạng thái tin #${id}.` };
}

/** Bật / tắt hiển thị công khai (active / inactive) */
export async function setAdminListingActiveAction(
  formData: FormData,
): Promise<AdminListingFormState> {
  const id = asTrimmed(formData, 'id');
  const activeRaw = asTrimmed(formData, 'isActive');
  const reason = asTrimmed(formData, 'reason');
  if (!id) return { error: 'Thiếu mã tin đăng.', message: null };
  const isActive = activeRaw === '1' || activeRaw === 'true';
  const result = await apiJson(`/${encodeURIComponent(id)}/set-active`, {
    method: 'POST',
    body: JSON.stringify({
      isActive,
      ...(reason ? { reason } : {}),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAdminListingPaths(id);
  return {
    error: null,
    message: isActive
      ? `Đã bật hiển thị tin #${id}.`
      : `Đã tắt hiển thị tin #${id}.`,
  };
}

/** Tạm ẩn tin (thường do report) — giữ status duyệt, isActive=false */
export async function hideAdminListingAction(
  formData: FormData,
): Promise<AdminListingFormState> {
  const id = asTrimmed(formData, 'id');
  const reason = asTrimmed(formData, 'reason') || 'Tạm ẩn do báo cáo vi phạm';
  if (!id) return { error: 'Thiếu mã tin đăng.', message: null };
  const result = await apiJson(`/${encodeURIComponent(id)}/hide`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAdminListingPaths(id);
  return { error: null, message: `Đã tạm ẩn tin #${id}.` };
}

/** Xử lý báo cáo — có thể kèm tạm ẩn tin + phương án xử lý */
export async function handleAdminListingReportAction(
  formData: FormData,
): Promise<AdminListingFormState> {
  const reportId = asTrimmed(formData, 'reportId');
  const status = asTrimmed(formData, 'status') || 'resolved';
  const resolutionNote = asTrimmed(formData, 'resolutionNote');
  const resolutionAction = asTrimmed(formData, 'resolutionAction');
  const hideListing =
    asTrimmed(formData, 'hideListing') === '1' ||
    asTrimmed(formData, 'hideListing') === 'true';
  if (!reportId) return { error: 'Thiếu mã báo cáo.', message: null };
  if (!resolutionAction) {
    return { error: 'Chọn phương án xử lý.', message: null };
  }

  const result = await apiJson(`/reports/${encodeURIComponent(reportId)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      status,
      resolutionAction,
      ...(resolutionNote ? { resolutionNote } : {}),
      hideListing,
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAdminListingPaths();
  revalidatePath('/dashboard/bao-cao');
  return {
    error: null,
    message: hideListing
      ? `Đã xử lý báo cáo #${reportId} và tạm ẩn tin.`
      : `Đã xử lý báo cáo #${reportId}.`,
  };
}

