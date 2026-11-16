'use server';

import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  buildAmenityFilterGroups,
  buildMarketingFilterLabels,
  buildMarketingFilterSummary,
  getActiveAmenityGroups,
  getActiveRentalPairs,
  getActiveRentalPreferences,
  getActiveSpecialAmenities,
  listActiveSpecialAmenityLabels,
  normalizeAmenityCatalog,
  type AmenityCatalog,
  type AmenityFilterGroup,
} from '@/lib/amenity-catalog';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export type AmenityFormState = {
  error: string | null;
  message: string | null;
};

const INITIAL: AmenityFormState = { error: null, message: null };
const API = `${getNestApiBaseUrl()}/admin/amenity-catalog`;
const PUBLIC_API = `${getNestApiBaseUrl()}/amenity-catalog`;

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

function asTrimmed(formData: FormData, key: string) {
  return String(formData.get(key) ?? '').trim();
}

function asBool(formData: FormData, key: string, fallback = true) {
  const raw = formData.get(key);
  if (raw == null) return fallback;
  const v = String(raw).toLowerCase();
  return v === '1' || v === 'true' || v === 'on' || v === 'yes';
}

function asInt(formData: FormData, key: string, fallback = 0) {
  const n = Number(asTrimmed(formData, key));
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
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

  const response = await fetch(`${useAuth ? API : PUBLIC_API}${path}`, {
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

function revalidateAmenityPaths() {
  revalidatePath('/admin/amenities');
  revalidatePath('/dashboard/tin-dang');
  revalidatePath('/tin-dang-tro');
  revalidatePath('/maps');
  revalidatePath('/');
}

export async function getAmenityCatalogAction(): Promise<AmenityCatalog> {
  const result = await apiJson<unknown>('', { method: 'GET' });
  if (!result.ok) {
    // Fallback rỗng đã normalize → seed mặc định phía client types
    return normalizeAmenityCatalog(null);
  }
  return normalizeAmenityCatalog(result.data);
}

export async function getAmenityGroupsForListingForm(): Promise<
  Array<{ id: string; label: string; description?: string; items: string[] }>
> {
  const catalog = await getActiveCatalogForForm();
  return getActiveAmenityGroups(catalog).map((g) => ({
    id: g.id,
    label: g.label,
    description: g.description,
    items: g.items.map((item) => item.label),
  }));
}

export async function getSpecialAmenitiesForListingForm(): Promise<
  Array<{ id: string; label: string; hint?: string }>
> {
  const catalog = await getActiveCatalogForForm();
  return getActiveSpecialAmenities(catalog).map((item) => ({
    id: item.id,
    label: item.label,
    hint: item.hint,
  }));
}

export async function getRentalConditionsForListingForm(): Promise<{
  pairs: Array<{
    id: string;
    label: string;
    allowLabel: string;
    denyLabel: string;
    allow: string;
    deny: string;
  }>;
  preferences: Array<{ id: string; label: string; exclusiveGroup?: string }>;
}> {
  const catalog = await getActiveCatalogForForm();
  return {
    pairs: getActiveRentalPairs(catalog).map((p) => ({
      id: p.id,
      label: p.label,
      allowLabel: p.allowLabel,
      denyLabel: p.denyLabel,
      allow: p.allow,
      deny: p.deny,
    })),
    preferences: getActiveRentalPreferences(catalog).map((p) => ({
      id: p.id,
      label: p.label,
      exclusiveGroup: p.exclusiveGroup,
    })),
  };
}

async function getActiveCatalogForForm(): Promise<AmenityCatalog> {
  const result = await apiJson<unknown>('', { method: 'GET', auth: false });
  if (!result.ok) {
    // Thử admin endpoint nếu public lỗi / chưa đăng nhập form vẫn cần data
    return getAmenityCatalogAction();
  }
  return normalizeAmenityCatalog(result.data);
}

/** Catalog lọc tiện ích cho trang public tin đăng / maps (không cần đăng nhập). */
export async function getAmenityFilterGroupsForPublic(): Promise<{
  groups: AmenityFilterGroup[];
  specialLabels: string[];
  marketingFilters: string[];
  marketingSummary: string;
}> {
  const result = await apiJson<unknown>('', { method: 'GET', auth: false });
  const catalog = result.ok
    ? normalizeAmenityCatalog(result.data)
    : normalizeAmenityCatalog(null);
  return {
    groups: buildAmenityFilterGroups(catalog),
    specialLabels: listActiveSpecialAmenityLabels(catalog),
    marketingFilters: buildMarketingFilterLabels(catalog),
    marketingSummary: buildMarketingFilterSummary(catalog),
  };
}

export async function createAmenityGroupAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const label = asTrimmed(formData, 'label');
  if (!label) return { error: 'Vui lòng nhập tên nhóm.', message: null };
  const result = await apiJson('/groups', {
    method: 'POST',
    body: JSON.stringify({
      label,
      description: asTrimmed(formData, 'description') || undefined,
      sortOrder: asInt(formData, 'sortOrder', 0),
      active: asBool(formData, 'active', true),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã tạo nhóm “${label}”.` };
}

export async function updateAmenityGroupAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const id = asTrimmed(formData, 'id');
  const label = asTrimmed(formData, 'label');
  if (!id) return { error: 'Thiếu mã nhóm.', message: null };
  if (!label) return { error: 'Vui lòng nhập tên nhóm.', message: null };
  const result = await apiJson(`/groups/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      label,
      description: asTrimmed(formData, 'description'),
      sortOrder: asInt(formData, 'sortOrder', 0),
      active: asBool(formData, 'active', true),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã cập nhật nhóm “${label}”.` };
}

export async function deleteAmenityGroupAction(formData: FormData) {
  const id = asTrimmed(formData, 'id');
  if (!id) return;
  await apiJson(`/groups/${encodeURIComponent(id)}`, { method: 'DELETE' });
  revalidateAmenityPaths();
}

export async function createAmenityItemAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const groupId = asTrimmed(formData, 'groupId');
  const label = asTrimmed(formData, 'label');
  if (!groupId) return { error: 'Thiếu nhóm.', message: null };
  if (!label) return { error: 'Vui lòng nhập tên tiện ích.', message: null };
  const result = await apiJson(`/groups/${encodeURIComponent(groupId)}/items`, {
    method: 'POST',
    body: JSON.stringify({
      label,
      hint: asTrimmed(formData, 'hint') || undefined,
      sortOrder: asInt(formData, 'sortOrder', 0),
      active: asBool(formData, 'active', true),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã thêm “${label}”.` };
}

export async function updateAmenityItemAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const groupId = asTrimmed(formData, 'groupId');
  const id = asTrimmed(formData, 'id');
  const label = asTrimmed(formData, 'label');
  if (!groupId || !id) return { error: 'Thiếu mã tiện ích.', message: null };
  if (!label) return { error: 'Vui lòng nhập tên tiện ích.', message: null };
  const result = await apiJson(
    `/groups/${encodeURIComponent(groupId)}/items/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        label,
        hint: asTrimmed(formData, 'hint'),
        sortOrder: asInt(formData, 'sortOrder', 0),
        active: asBool(formData, 'active', true),
      }),
    },
  );
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã cập nhật “${label}”.` };
}

export async function deleteAmenityItemAction(formData: FormData) {
  const groupId = asTrimmed(formData, 'groupId');
  const id = asTrimmed(formData, 'id');
  if (!groupId || !id) return;
  await apiJson(
    `/groups/${encodeURIComponent(groupId)}/items/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
  revalidateAmenityPaths();
}

export async function createAmenitySpecialAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const label = asTrimmed(formData, 'label');
  if (!label) return { error: 'Vui lòng nhập tên thuộc tính đặc biệt.', message: null };
  const result = await apiJson('/specials', {
    method: 'POST',
    body: JSON.stringify({
      label,
      hint: asTrimmed(formData, 'hint') || undefined,
      mapPriority: Math.max(0, asInt(formData, 'mapPriority', 40)),
      sortOrder: asInt(formData, 'sortOrder', 0),
      active: asBool(formData, 'active', true),
      role: asTrimmed(formData, 'role') === 'newly_built' ? 'newly_built' : 'none',
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã thêm đặc biệt “${label}”.` };
}

export async function updateAmenitySpecialAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const id = asTrimmed(formData, 'id');
  const label = asTrimmed(formData, 'label');
  if (!id) return { error: 'Thiếu mã thuộc tính.', message: null };
  if (!label) return { error: 'Vui lòng nhập tên thuộc tính.', message: null };
  const result = await apiJson(`/specials/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      label,
      hint: asTrimmed(formData, 'hint'),
      mapPriority: Math.max(0, asInt(formData, 'mapPriority', 40)),
      sortOrder: asInt(formData, 'sortOrder', 0),
      active: asBool(formData, 'active', true),
      role: asTrimmed(formData, 'role') === 'newly_built' ? 'newly_built' : 'none',
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã cập nhật “${label}”.` };
}

export async function deleteAmenitySpecialAction(formData: FormData) {
  const id = asTrimmed(formData, 'id');
  if (!id) return;
  await apiJson(`/specials/${encodeURIComponent(id)}`, { method: 'DELETE' });
  revalidateAmenityPaths();
}

export async function createRentalPairAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const label = asTrimmed(formData, 'label');
  if (!label) return { error: 'Vui lòng nhập tên điều kiện.', message: null };
  const allowLabel = asTrimmed(formData, 'allowLabel') || 'Có';
  const denyLabel = asTrimmed(formData, 'denyLabel') || 'Không';
  const result = await apiJson('/rental-pairs', {
    method: 'POST',
    body: JSON.stringify({
      label,
      allowLabel,
      denyLabel,
      allow: asTrimmed(formData, 'allow') || `${label} — ${allowLabel}`,
      deny: asTrimmed(formData, 'deny') || `${label} — ${denyLabel}`,
      sortOrder: asInt(formData, 'sortOrder', 0),
      active: asBool(formData, 'active', true),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã thêm điều kiện “${label}”.` };
}

export async function updateRentalPairAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const id = asTrimmed(formData, 'id');
  const label = asTrimmed(formData, 'label');
  if (!id) return { error: 'Thiếu mã điều kiện.', message: null };
  if (!label) return { error: 'Vui lòng nhập tên điều kiện.', message: null };
  const result = await apiJson(`/rental-pairs/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      label,
      allowLabel: asTrimmed(formData, 'allowLabel'),
      denyLabel: asTrimmed(formData, 'denyLabel'),
      allow: asTrimmed(formData, 'allow'),
      deny: asTrimmed(formData, 'deny'),
      sortOrder: asInt(formData, 'sortOrder', 0),
      active: asBool(formData, 'active', true),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã cập nhật “${label}”.` };
}

export async function deleteRentalPairAction(formData: FormData) {
  const id = asTrimmed(formData, 'id');
  if (!id) return;
  await apiJson(`/rental-pairs/${encodeURIComponent(id)}`, { method: 'DELETE' });
  revalidateAmenityPaths();
}

export async function createRentalPreferenceAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const label = asTrimmed(formData, 'label');
  if (!label) return { error: 'Vui lòng nhập tên ưu tiên.', message: null };
  const result = await apiJson('/rental-preferences', {
    method: 'POST',
    body: JSON.stringify({
      label,
      exclusiveGroup: asTrimmed(formData, 'exclusiveGroup') || undefined,
      sortOrder: asInt(formData, 'sortOrder', 0),
      active: asBool(formData, 'active', true),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã thêm ưu tiên “${label}”.` };
}

export async function updateRentalPreferenceAction(
  _prev: AmenityFormState = INITIAL,
  formData: FormData,
): Promise<AmenityFormState> {
  const id = asTrimmed(formData, 'id');
  const label = asTrimmed(formData, 'label');
  if (!id) return { error: 'Thiếu mã ưu tiên.', message: null };
  if (!label) return { error: 'Vui lòng nhập tên ưu tiên.', message: null };
  const result = await apiJson(`/rental-preferences/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify({
      label,
      exclusiveGroup: asTrimmed(formData, 'exclusiveGroup'),
      sortOrder: asInt(formData, 'sortOrder', 0),
      active: asBool(formData, 'active', true),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: `Đã cập nhật “${label}”.` };
}

export async function deleteRentalPreferenceAction(formData: FormData) {
  const id = asTrimmed(formData, 'id');
  if (!id) return;
  await apiJson(`/rental-preferences/${encodeURIComponent(id)}`, { method: 'DELETE' });
  revalidateAmenityPaths();
}

export async function resetAmenityCatalogAction(): Promise<AmenityFormState> {
  const result = await apiJson('/reset', { method: 'POST', body: '{}' });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return { error: null, message: 'Đã khôi phục catalog mặc định trên database.' };
}

/** Khởi tạo catalog (nếu thiếu) + import labels vào bảng amenities */
export async function ensureAmenityCatalogAction(): Promise<AmenityFormState> {
  const result = await apiJson<{
    catalogSeeded?: boolean;
    amenitiesUpserted?: number;
    amenitiesTotal?: number;
  }>('/ensure', { method: 'POST', body: '{}' });
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  const seeded = result.data.catalogSeeded ? 'đã seed catalog; ' : '';
  const upserted = result.data.amenitiesUpserted ?? 0;
  const total = result.data.amenitiesTotal ?? 0;
  return {
    error: null,
    message: `Đã khởi tạo/đồng bộ DB (${seeded}cập nhật ${upserted}, tổng amenities ${total}).`,
  };
}

export async function syncAmenityCatalogFlatAction(): Promise<AmenityFormState> {
  const result = await apiJson<{ upserted?: number; total?: number }>(
    '/sync-amenities',
    { method: 'POST', body: '{}' },
  );
  if (!result.ok) return { error: result.error, message: null };
  revalidateAmenityPaths();
  return {
    error: null,
    message: `Đã đồng bộ amenities (cập nhật ${result.data.upserted ?? 0}, tổng ${result.data.total ?? 0}).`,
  };
}
