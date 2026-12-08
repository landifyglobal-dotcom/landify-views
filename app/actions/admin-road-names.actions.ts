'use server';
import { nestFetch } from '@/lib/server/nest-fetch';

import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const API = `${getNestApiBaseUrl()}/road-names`;

export type RoadNameItem = {
  id: string;
  wardId: string;
  provinceId: string | null;
  name: string;
  type: string | null;
  alias: string | null;
  notes: string | null;
  osmId: string | null;
  status: string;
};

export type RoadNamesListResponse = {
  items: RoadNameItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type RoadNameFormState = {
  error: string | null;
  message: string | null;
};

const INITIAL: RoadNameFormState = { error: null, message: null };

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
    return response.statusText.toLowerCase().includes('unauthorized');
  }
}

async function handleExpiredSession(response: Response) {
  if (await shouldForceRelogin(response)) {
    clearAccessToken();
    redirect('/login');
  }
}

async function parseErrorMessage(response: Response, fallback: string) {
  try {
    const payload = await response.json();
    if (typeof payload?.message === 'string') return payload.message;
    if (Array.isArray(payload?.message) && payload.message.length > 0) {
      return String(payload.message[0]);
    }
  } catch {
    // ignore
  }
  return fallback;
}

function asTrimmed(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

function normalizeRoad(raw: Record<string, unknown>): RoadNameItem {
  return {
    id: String(raw.id ?? ''),
    wardId: String(raw.wardId ?? raw.ward_id ?? ''),
    provinceId:
      raw.provinceId != null || raw.province_id != null
        ? String(raw.provinceId ?? raw.province_id)
        : null,
    name: String(raw.name ?? ''),
    type: raw.type != null ? String(raw.type) : null,
    alias: raw.alias != null ? String(raw.alias) : null,
    notes: raw.notes != null ? String(raw.notes) : null,
    osmId:
      raw.osmId != null || raw.osm_id != null ? String(raw.osmId ?? raw.osm_id) : null,
    status: String(raw.status ?? 'active'),
  };
}

function parseListPayload(
  data: Partial<RoadNamesListResponse> & { items?: unknown },
  fallbackLimit: number,
): RoadNamesListResponse {
  const rawItems = Array.isArray(data.items) ? data.items : [];
  const items = rawItems
    .filter((item): item is Record<string, unknown> => !!item && typeof item === 'object')
    .map(normalizeRoad)
    .filter((item) => item.id);

  return {
    items,
    total: Number(data.total) || items.length,
    page: Number(data.page) || 1,
    limit: Number(data.limit) || fallbackLimit,
    totalPages: Number(data.totalPages) || 1,
  };
}

/** Public-ish helper for dropdowns (chỉ trả về bản ghi có tên). */
export async function getRoadNamesAction(params?: {
  wardId?: string;
  q?: string;
  limit?: number;
  page?: number;
  status?: string;
}): Promise<RoadNamesListResponse> {
  const qs = new URLSearchParams();
  if (params?.wardId) qs.set('wardId', params.wardId);
  if (params?.q) qs.set('q', params.q);
  if (params?.status) qs.set('status', params.status);
  qs.set('page', String(params?.page ?? 1));
  qs.set('limit', String(params?.limit ?? 200));

  try {
    const response = await nestFetch(`${API}?${qs.toString()}`, { cache: 'no-store' });
    if (!response.ok) {
      return { items: [], total: 0, page: 1, limit: 200, totalPages: 1 };
    }
    const data = (await response.json()) as Partial<RoadNamesListResponse> & {
      items?: unknown;
    };
    const parsed = parseListPayload(data, params?.limit ?? 200);
    return {
      ...parsed,
      items: parsed.items.filter((item) => item.name),
    };
  } catch {
    return { items: [], total: 0, page: 1, limit: 200, totalPages: 1 };
  }
}

/** Tên đường DISTINCT theo ward — form đăng tin / dropdown. */
export async function getDistinctRoadNamesByWardAction(
  wardId: string,
  status = 'active',
  /** Khung bản đồ [west, south, east, north] — chỉ lấy đường cắt khung này */
  bbox?: [number, number, number, number] | null,
): Promise<string[]> {
  const wid = String(wardId || '').trim();
  if (!wid) return [];

  const qs = new URLSearchParams();
  qs.set('wardId', wid);
  if (status) qs.set('status', status);
  if (bbox && bbox.length === 4 && bbox.every((n) => Number.isFinite(n))) {
    qs.set('west', String(bbox[0]));
    qs.set('south', String(bbox[1]));
    qs.set('east', String(bbox[2]));
    qs.set('north', String(bbox[3]));
  }

  try {
    const response = await nestFetch(`${API}/distinct-names?${qs.toString()}`, {
      cache: 'no-store',
    });
    if (!response.ok) return [];
    const data = (await response.json()) as { items?: unknown };
    if (!Array.isArray(data.items)) return [];
    return data.items
      .map((item) => String(item ?? '').trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

export type NearestRoadName = {
  id: string;
  wardId: string;
  name: string;
  type: string | null;
  alias: string | null;
  distanceM: number;
};

/** Đường gần nhất theo lat/lng. */
export async function getNearestRoadNameAction(params: {
  lat: number;
  lng: number;
  maxDistanceM?: number;
  wardId?: string;
}): Promise<NearestRoadName | null> {
  if (!Number.isFinite(params.lat) || !Number.isFinite(params.lng)) return null;

  const qs = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
  });
  if (params.maxDistanceM != null) qs.set('maxDistanceM', String(params.maxDistanceM));
  if (params.wardId) qs.set('wardId', params.wardId);

  try {
    const response = await nestFetch(`${API}/nearest?${qs.toString()}`, {
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { item?: Record<string, unknown> | null };
    const item = data.item;
    if (!item || typeof item !== 'object') return null;
    const name = String(item.name ?? '').trim();
    if (!name) return null;
    return {
      id: String(item.id ?? ''),
      wardId: String(item.wardId ?? item.ward_id ?? ''),
      name,
      type: item.type != null ? String(item.type) : null,
      alias: item.alias != null ? String(item.alias) : null,
      distanceM: Number(item.distanceM) || 0,
    };
  } catch {
    return null;
  }
}

export type RoadMapFocus = {
  id?: string;
  lat: number;
  lng: number;
  bbox: [number, number, number, number];
  name: string;
  wardId: string;
};

/** Tâm + bbox đường theo ward + tên — zoom map form đăng tin. */
export async function getRoadMapFocusAction(
  wardId: string,
  name: string,
): Promise<RoadMapFocus | null> {
  const wid = String(wardId || '').trim();
  const roadName = String(name || '').trim();
  if (!wid || !roadName) return null;

  const qs = new URLSearchParams({ wardId: wid, name: roadName });
  try {
    const response = await nestFetch(`${API}/focus?${qs.toString()}`, {
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { focus?: Record<string, unknown> | null };
    const focus = data.focus;
    if (!focus || typeof focus !== 'object') return null;
    const lat = Number(focus.lat);
    const lng = Number(focus.lng);
    const bboxRaw = Array.isArray(focus.bbox) ? focus.bbox.map(Number) : [];
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      bboxRaw.length !== 4 ||
      bboxRaw.some((n) => !Number.isFinite(n))
    ) {
      return null;
    }
    return {
      id: focus.id != null ? String(focus.id) : undefined,
      lat,
      lng,
      bbox: bboxRaw as [number, number, number, number],
      name: String(focus.name || roadName),
      wardId: String(focus.wardId || wid),
    };
  } catch {
    return null;
  }
}

/** Danh sách admin — phân trang / lọc / status=all. */
export async function getAdminRoadNames(params?: {
  wardId?: string;
  q?: string;
  status?: string;
  page?: number;
  limit?: number;
  provinceId?: string;
}): Promise<RoadNamesListResponse> {
  const limit = params?.limit ?? 20;
  const qs = new URLSearchParams();
  if (params?.wardId) qs.set('wardId', params.wardId);
  if (params?.q) qs.set('q', params.q);
  if (params?.status) qs.set('status', params.status);
  if (params?.provinceId) qs.set('provinceId', params.provinceId);
  qs.set('page', String(params?.page ?? 1));
  qs.set('limit', String(limit));

  try {
    const response = await nestFetch(`${API}?${qs.toString()}`, { cache: 'no-store' });
    if (!response.ok) {
      return { items: [], total: 0, page: 1, limit, totalPages: 1 };
    }
    const data = (await response.json()) as Partial<RoadNamesListResponse> & {
      items?: unknown;
    };
    return parseListPayload(data, limit);
  } catch {
    return { items: [], total: 0, page: 1, limit, totalPages: 1 };
  }
}

export async function createRoadNameAction(
  _prev: RoadNameFormState = INITIAL,
  formData: FormData,
): Promise<RoadNameFormState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };

  const wardId = asTrimmed(formData, 'wardId');
  const name = asTrimmed(formData, 'name');
  const type = asTrimmed(formData, 'type');
  const alias = asTrimmed(formData, 'alias');
  const notes = asTrimmed(formData, 'notes');
  const status = asTrimmed(formData, 'status') || 'active';
  const provinceId = asTrimmed(formData, 'provinceId');

  if (!wardId) return { error: 'Vui lòng chọn phường/xã.', message: null };
  if (!name) return { error: 'Vui lòng nhập tên đường / hẻm.', message: null };

  try {
    const response = await nestFetch(API, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        wardId,
        name,
        type: type || undefined,
        alias: alias || undefined,
        notes: notes || undefined,
        status,
        provinceId: provinceId || undefined,
      }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return {
        error: await parseErrorMessage(response, 'Không thể tạo tên đường.'),
        message: null,
      };
    }
    revalidatePath('/admin/road-names');
    return { error: null, message: `Đã thêm “${name}”.` };
  } catch {
    return { error: 'Không thể tạo tên đường.', message: null };
  }
}

export async function updateRoadNameAction(
  _prev: RoadNameFormState = INITIAL,
  formData: FormData,
): Promise<RoadNameFormState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };

  const id = asTrimmed(formData, 'id');
  const wardId = asTrimmed(formData, 'wardId');
  const name = asTrimmed(formData, 'name');
  const type = asTrimmed(formData, 'type');
  const alias = asTrimmed(formData, 'alias');
  const notes = asTrimmed(formData, 'notes');
  const status = asTrimmed(formData, 'status') || 'active';

  if (!id) return { error: 'Thiếu mã bản ghi.', message: null };
  if (!wardId) return { error: 'Vui lòng chọn phường/xã.', message: null };
  if (!name) return { error: 'Vui lòng nhập tên đường / hẻm.', message: null };

  try {
    const response = await nestFetch(`${API}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({
        wardId,
        name,
        type: type || null,
        alias: alias || null,
        notes: notes || null,
        status,
      }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return {
        error: await parseErrorMessage(response, 'Không thể cập nhật tên đường.'),
        message: null,
      };
    }
    revalidatePath('/admin/road-names');
    return { error: null, message: `Đã cập nhật “${name}”.` };
  } catch {
    return { error: 'Không thể cập nhật tên đường.', message: null };
  }
}

export async function deleteRoadNameAction(formData: FormData) {
  const headers = getAuthHeaders();
  if (!headers) return;
  const id = asTrimmed(formData, 'id');
  if (!id) return;

  try {
    const response = await nestFetch(`${API}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
  } catch {
    // ignore
  }
  revalidatePath('/admin/road-names');
}
