'use server';
import { nestFetch } from '@/lib/server/nest-fetch';

import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

const API_BASE_URL = getNestApiBaseUrl();
const ADMIN_API = `${API_BASE_URL}/admin/nearby-places`;

export type PlaceCategory = {
  id: number;
  name: string;
  icon: string | null;
};

export type NearbyPlace = {
  id: string | number;
  name: string;
  categoryId: number;
  address: string | null;
  latitude: string | number | null;
  longitude: string | number | null;
  createdBy: string | number | null;
  createdAt?: string;
  category?: PlaceCategory | null;
};

export type NearbyPlacesListResponse = {
  items: NearbyPlace[];
  total: number;
  page: number;
  limit: number;
  totalPages?: number;
};

export type OsmImportSamplePlace = {
  name: string;
  categoryName: string;
  address: string | null;
  latitude: number;
  longitude: number;
};

export type OsmImportPreview = {
  importableCount: number;
  skipped: number;
  errors: string[];
  categoriesDetected: string[];
  samplePlaces: OsmImportSamplePlace[];
};

export type OsmImportResult = {
  success: boolean;
  imported: number;
  skipped: number;
  categoriesCreated: number;
  errors: string[];
  placeIds?: Array<string | number>;
  preview?: OsmImportPreview;
};

export type AdminNearbyActionState = {
  error: string | null;
  message: string | null;
};

export type AdminNearbyImportState = {
  error: string | null;
  message: string | null;
  preview: OsmImportPreview | null;
  result: OsmImportResult | null;
};

const INITIAL: AdminNearbyActionState = { error: null, message: null };
const IMPORT_INITIAL: AdminNearbyImportState = {
  error: null,
  message: null,
  preview: null,
  result: null,
};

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

function buildImportMultipart(formData: FormData) {
  const file = formData.get('file');
  if (!(file instanceof File) || file.size <= 0) {
    return { error: 'Vui lòng chọn file GeoJSON (.geojson / .json).' as const, body: null };
  }

  const name = file.name.toLowerCase();
  if (!name.endsWith('.geojson') && !name.endsWith('.json')) {
    return { error: 'Chỉ chấp nhận file .geojson hoặc .json.' as const, body: null };
  }

  const body = new FormData();
  body.append('file', file);

  const categoryId = asTrimmed(formData, 'categoryId');
  const defaultCategoryId = asTrimmed(formData, 'defaultCategoryId');
  if (categoryId) body.append('categoryId', categoryId);
  if (defaultCategoryId) body.append('defaultCategoryId', defaultCategoryId);

  body.append(
    'autoCreateCategories',
    formData.get('autoCreateCategories') === 'on' || formData.get('autoCreateCategories') === 'true'
      ? 'true'
      : 'false',
  );
  body.append(
    'skipWithoutName',
    formData.get('skipWithoutName') === 'on' || formData.get('skipWithoutName') === 'true'
      ? 'true'
      : 'false',
  );

  return { error: null, body };
}

export async function getAdminPlaceCategories(): Promise<PlaceCategory[]> {
  const headers = getAuthHeaders(false);
  try {
    const response = await nestFetch(`${ADMIN_API}/categories`, {
      method: 'GET',
      headers: headers ?? undefined,
      cache: 'no-store',
    });
    if (!response.ok) return [];
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function getAdminNearbyPlaces(params?: {
  page?: number;
  limit?: number;
  categoryId?: number;
  q?: string;
}): Promise<NearbyPlacesListResponse> {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;
  const qs = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (params?.categoryId) qs.set('categoryId', String(params.categoryId));
  if (params?.q?.trim()) qs.set('q', params.q.trim());

  const headers = getAuthHeaders(false);
  try {
    const response = await nestFetch(`${ADMIN_API}?${qs}`, {
      method: 'GET',
      headers: headers ?? undefined,
      cache: 'no-store',
    });
    if (!response.ok) {
      return { items: [], total: 0, page, limit, totalPages: 1 };
    }
    const data = (await response.json()) as NearbyPlacesListResponse;
    const total = Number(data?.total ?? 0);
    const safeLimit = Number(data?.limit ?? limit) || limit;
    return {
      items: Array.isArray(data?.items) ? data.items : [],
      total,
      page: Number(data?.page ?? page),
      limit: safeLimit,
      totalPages:
        Number(data?.totalPages) || Math.max(1, Math.ceil(total / safeLimit) || 1),
    };
  } catch {
    return { items: [], total: 0, page, limit, totalPages: 1 };
  }
}

export async function createPlaceCategoryAction(
  _prev: AdminNearbyActionState = INITIAL,
  formData: FormData,
): Promise<AdminNearbyActionState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };

  const name = asTrimmed(formData, 'name');
  const icon = asTrimmed(formData, 'icon');
  if (!name) return { error: 'Vui lòng nhập tên loại.', message: null };

  try {
    const response = await nestFetch(`${ADMIN_API}/categories`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ name, icon: icon || undefined }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return { error: await parseErrorMessage(response, 'Không thể tạo loại địa điểm.'), message: null };
    }
    revalidatePath('/admin/nearby-places');
    return { error: null, message: 'Đã tạo loại địa điểm.' };
  } catch {
    return { error: 'Không thể tạo loại địa điểm.', message: null };
  }
}

export async function updatePlaceCategoryAction(
  _prev: AdminNearbyActionState = INITIAL,
  formData: FormData,
): Promise<AdminNearbyActionState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };

  const id = Number(asTrimmed(formData, 'id'));
  const name = asTrimmed(formData, 'name');
  const icon = asTrimmed(formData, 'icon');
  if (!id) return { error: 'ID loại không hợp lệ.', message: null };
  if (!name) return { error: 'Vui lòng nhập tên loại.', message: null };

  try {
    const response = await nestFetch(`${ADMIN_API}/categories/${id}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ name, icon: icon || null }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return { error: await parseErrorMessage(response, 'Không thể cập nhật loại.'), message: null };
    }
    revalidatePath('/admin/nearby-places');
    return { error: null, message: 'Đã cập nhật loại địa điểm.' };
  } catch {
    return { error: 'Không thể cập nhật loại địa điểm.', message: null };
  }
}

export async function deletePlaceCategoryAction(formData: FormData) {
  const headers = getAuthHeaders();
  if (!headers) return;
  const id = Number(asTrimmed(formData, 'id'));
  if (!id) return;

  try {
    const response = await nestFetch(`${ADMIN_API}/categories/${id}`, {
      method: 'DELETE',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
  } catch {
    // ignore
  }
  revalidatePath('/admin/nearby-places');
}

export async function createNearbyPlaceAction(
  _prev: AdminNearbyActionState = INITIAL,
  formData: FormData,
): Promise<AdminNearbyActionState> {
  const headers = getAuthHeaders();
  if (!headers) return { error: 'Vui lòng đăng nhập lại.', message: null };

  const name = asTrimmed(formData, 'name');
  const categoryId = Number(asTrimmed(formData, 'categoryId'));
  const address = asTrimmed(formData, 'address');
  const latitude = Number(asTrimmed(formData, 'latitude'));
  const longitude = Number(asTrimmed(formData, 'longitude'));

  if (!name) return { error: 'Vui lòng nhập tên địa điểm.', message: null };
  if (!categoryId) return { error: 'Vui lòng chọn loại địa điểm.', message: null };
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return { error: 'Vĩ độ / kinh độ không hợp lệ.', message: null };
  }

  try {
    const response = await nestFetch(ADMIN_API, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name,
        categoryId,
        address: address || undefined,
        latitude,
        longitude,
      }),
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return { error: await parseErrorMessage(response, 'Không thể tạo địa điểm.'), message: null };
    }
    revalidatePath('/admin/nearby-places');
    return { error: null, message: 'Đã tạo địa điểm lân cận.' };
  } catch {
    return { error: 'Không thể tạo địa điểm lân cận.', message: null };
  }
}

export async function deleteNearbyPlaceAction(formData: FormData) {
  const headers = getAuthHeaders();
  if (!headers) return;
  const id = asTrimmed(formData, 'id');
  if (!id) return;

  try {
    const response = await nestFetch(`${ADMIN_API}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
  } catch {
    // ignore
  }
  revalidatePath('/admin/nearby-places');
}

export async function previewOsmGeojsonImportAction(
  _prev: AdminNearbyImportState = IMPORT_INITIAL,
  formData: FormData,
): Promise<AdminNearbyImportState> {
  const headers = getAuthHeaders(false);
  if (!headers) {
    return { error: 'Vui lòng đăng nhập lại.', message: null, preview: null, result: null };
  }

  const prepared = buildImportMultipart(formData);
  if (prepared.error || !prepared.body) {
    return { error: prepared.error, message: null, preview: null, result: null };
  }

  try {
    const response = await nestFetch(`${ADMIN_API}/import/geojson/preview`, {
      method: 'POST',
      headers,
      body: prepared.body,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return {
        error: await parseErrorMessage(response, 'Không thể xem trước file import.'),
        message: null,
        preview: null,
        result: null,
      };
    }
    const preview = (await response.json()) as OsmImportPreview;
    return {
      error: null,
      message: `Xem trước: ${preview.importableCount ?? 0} địa điểm có thể import.`,
      preview,
      result: null,
    };
  } catch {
    return {
      error: 'Không thể xem trước file import.',
      message: null,
      preview: null,
      result: null,
    };
  }
}

export async function importOsmGeojsonAction(
  _prev: AdminNearbyImportState = IMPORT_INITIAL,
  formData: FormData,
): Promise<AdminNearbyImportState> {
  const headers = getAuthHeaders(false);
  if (!headers) {
    return { error: 'Vui lòng đăng nhập lại.', message: null, preview: null, result: null };
  }

  const prepared = buildImportMultipart(formData);
  if (prepared.error || !prepared.body) {
    return { error: prepared.error, message: null, preview: null, result: null };
  }

  try {
    const response = await nestFetch(`${ADMIN_API}/import/geojson`, {
      method: 'POST',
      headers,
      body: prepared.body,
      cache: 'no-store',
    });
    await handleExpiredSession(response);
    if (!response.ok) {
      return {
        error: await parseErrorMessage(response, 'Không thể import GeoJSON.'),
        message: null,
        preview: null,
        result: null,
      };
    }
    const result = (await response.json()) as OsmImportResult;
    revalidatePath('/admin/nearby-places');
    return {
      error: null,
      message:
        `Đã import ${result.imported ?? 0} địa điểm` +
        (result.categoriesCreated ? ` · tạo ${result.categoriesCreated} loại mới` : '') +
        '.',
      preview: result.preview ?? null,
      result,
    };
  } catch {
    return {
      error: 'Không thể import GeoJSON.',
      message: null,
      preview: null,
      result: null,
    };
  }
}

export async function runOsmGeojsonImportAction(
  _prev: AdminNearbyImportState = IMPORT_INITIAL,
  formData: FormData,
): Promise<AdminNearbyImportState> {
  const intent = asTrimmed(formData, 'intent') || 'preview';
  if (intent === 'import') {
    return importOsmGeojsonAction(_prev, formData);
  }
  return previewOsmGeojsonImportAction(_prev, formData);
}
