'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import type {
  AdminSupportContact,
  NearbySupportContact,
  PublicSupportContact,
  SupportContactInput,
  SupportContactType,
} from '@/lib/support-contacts';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { nestJson } from '@/lib/server/nest-json';
import { revalidatePath } from 'next/cache';

const FORBIDDEN = 'Chỉ quản trị viên được quản lý danh bạ Hỗ trợ / Cứu hộ.';
type Result = { ok: boolean; error: string | null };

const ADMIN_PATH = '/admin/support-contacts';

async function publicGet<T>(path: string, revalidate = 60): Promise<T | null> {
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}${path}`, {
      next: { revalidate },
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

// ---------- Công khai ----------

export async function getSupportContactTypesAction(): Promise<SupportContactType[]> {
  return (await publicGet<SupportContactType[]>('/support-contacts/types', 300)) ?? [];
}

/** Đơn vị phụ trách phường (kể cả đơn vị toàn thành phố); không truyền phường → tất cả */
export async function getSupportContactsAction(q: {
  wardId?: number | string | null;
  typeId?: number | null;
}): Promise<{ items: PublicSupportContact[]; total: number }> {
  const sp = new URLSearchParams();
  const ward = Math.trunc(Number(q.wardId));
  if (ward > 0) sp.set('wardId', String(ward));
  const type = Math.trunc(Number(q.typeId));
  if (type > 0) sp.set('typeId', String(type));
  const qs = sp.toString();
  return (
    (await publicGet<{ items: PublicSupportContact[]; total: number }>(`/support-contacts${qs ? `?${qs}` : ''}`)) ?? {
      items: [],
      total: 0,
    }
  );
}

// ---------- Admin ----------

export type AdminSupportContactQuery = {
  q?: string;
  typeId?: number | string;
  wardId?: number | string;
  active?: string;
  page?: number;
};

export async function getAdminSupportContactsAction(q: AdminSupportContactQuery) {
  const sp = new URLSearchParams();
  if (q.q?.trim()) sp.set('q', q.q.trim());
  if (Math.trunc(Number(q.typeId)) > 0) sp.set('typeId', String(Math.trunc(Number(q.typeId))));
  if (Math.trunc(Number(q.wardId)) > 0) sp.set('wardId', String(Math.trunc(Number(q.wardId))));
  if (q.active === 'true' || q.active === 'false') sp.set('active', q.active);
  sp.set('page', String(Math.max(1, Number(q.page) || 1)));
  sp.set('limit', '20');
  const res = await nestJson<{
    items: AdminSupportContact[];
    total: number;
    page: number;
    limit: number;
  }>(`/admin/support-contacts?${sp.toString()}`, {
    forbiddenMessage: FORBIDDEN,
  });
  return res.ok ? { ...res.data, error: null } : { items: [], total: 0, page: 1, limit: 20, error: res.error };
}

export async function getAdminSupportContactTypesAction(): Promise<{
  types: SupportContactType[];
  error: string | null;
}> {
  const res = await nestJson<SupportContactType[]>('/admin/support-contacts/types', { forbiddenMessage: FORBIDDEN });
  return res.ok ? { types: res.data, error: null } : { types: [], error: res.error };
}

function toPayload(input: SupportContactInput) {
  const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));
  return {
    typeId: Math.trunc(Number(input.typeId)),
    name: input.name.trim(),
    contactName: input.contactName.trim() || undefined,
    phone: input.phone.trim(),
    phoneAlt: input.phoneAlt.trim() || undefined,
    email: input.email.trim() || undefined,
    address: input.address.trim() || undefined,
    workingHours: input.is24h ? undefined : input.workingHours.trim() || undefined,
    is24h: input.is24h,
    wardIds: input.cityWide ? [] : input.wardIds,
    cityWide: input.cityWide,
    lat: num(input.lat),
    lng: num(input.lng),
    note: input.note.trim() || undefined,
    isActive: input.isActive,
    sortOrder: Math.trunc(Number(input.sortOrder)) || 0,
  };
}

async function send(path: string, method: string, body?: unknown): Promise<Result> {
  const res = await nestJson<unknown>(path, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    forbiddenMessage: FORBIDDEN,
  });
  if (!res.ok) return { ok: false, error: res.error };
  revalidatePath(ADMIN_PATH);
  revalidatePath('/dich-vu');
  return { ok: true, error: null };
}

export async function saveSupportContactAction(id: number | null, input: SupportContactInput): Promise<Result> {
  const body = toPayload(input);
  return id
    ? send(`/admin/support-contacts/${Math.trunc(id)}`, 'PUT', body)
    : send('/admin/support-contacts', 'POST', body);
}

export async function deleteSupportContactAction(id: number): Promise<Result> {
  return send(`/admin/support-contacts/${Math.trunc(id)}`, 'DELETE');
}

export async function saveSupportContactTypeAction(
  id: number | null,
  data: {
    code: string;
    name: string;
    icon?: string;
    isEmergency?: boolean;
    sortOrder?: number;
    isActive?: boolean;
  },
): Promise<Result> {
  return id
    ? send(`/admin/support-contacts/types/${Math.trunc(id)}`, 'PATCH', data)
    : send('/admin/support-contacts/types', 'POST', data);
}

/** SOS: đơn vị gần toạ độ nhất theo mã phân loại (không cache — vị trí thay đổi) */
export type SupportContactsPageQuery = {
  /** Id loại; mảng rỗng = không loại nào (tắt hết) */
  typeIds?: number[];
  q?: string;
  lat?: number | null;
  lng?: number | null;
  page?: number;
  limit?: number;
};

export type SupportContactsPage = {
  items: Array<PublicSupportContact & { distanceKm: number | null }>;
  total: number;
  page: number;
  limit: number;
  error: string | null;
};

/** Panel bản đồ: 1 trang đơn vị có toạ độ (mặc định 10), sắp theo khoảng cách nếu có lat/lng */
export async function getSupportContactsPageAction(q: SupportContactsPageQuery): Promise<SupportContactsPage> {
  const page = Math.min(1000, Math.max(1, Math.trunc(Number(q.page)) || 1));
  const limit = Math.min(50, Math.max(1, Math.trunc(Number(q.limit)) || 10));
  const empty = { items: [], total: 0, page, limit };
  const sp = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (q.typeIds) {
    const ids = q.typeIds.map((n) => Math.trunc(Number(n))).filter((n) => n > 0);
    if (!ids.length) return { ...empty, error: null };
    sp.set('typeIds', ids.slice(0, 50).join(','));
  }
  const term = String(q.q ?? '')
    .trim()
    .slice(0, 100);
  if (term) sp.set('q', term);
  const lat = Number(q.lat);
  const lng = Number(q.lng);
  if (q.lat != null && q.lng != null && Number.isFinite(lat) && Number.isFinite(lng)) {
    sp.set('lat', lat.toFixed(5));
    sp.set('lng', lng.toFixed(5));
  }
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}/support-contacts/page?${sp.toString()}`, { cache: 'no-store' });
    if (!res.ok) return { ...empty, error: 'Không tải được danh sách đơn vị.' };
    const data = (await res.json()) as Omit<SupportContactsPage, 'error'>;
    return {
      items: data.items ?? [],
      total: data.total ?? 0,
      page: data.page ?? page,
      limit: data.limit ?? limit,
      error: null,
    };
  } catch {
    return { ...empty, error: 'Không kết nối được máy chủ.' };
  }
}

export async function getNearestSupportContactsAction(q: {
  lat: number;
  lng: number;
  types: string[];
  limit?: number;
}): Promise<{ items: NearbySupportContact[]; cityWide: PublicSupportContact[]; error: string | null }> {
  const lat = Number(q.lat);
  const lng = Number(q.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { items: [], cityWide: [], error: 'Vị trí không hợp lệ.' };
  }
  const sp = new URLSearchParams({
    lat: lat.toFixed(6),
    lng: lng.toFixed(6),
    limit: String(Math.min(20, Math.max(1, Math.trunc(Number(q.limit)) || 5))),
  });
  const types = q.types.filter((t) => /^[a-z0-9_]{2,40}$/.test(t));
  if (types.length) sp.set('types', types.join(','));
  try {
    const res = await nestFetch(`${getNestApiBaseUrl()}/support-contacts/nearest?${sp.toString()}`, { cache: 'no-store' });
    if (!res.ok) return { items: [], cityWide: [], error: 'Không tải được danh sách đơn vị gần bạn.' };
    const data = (await res.json()) as { items: NearbySupportContact[]; cityWide: PublicSupportContact[] };
    return { items: data.items ?? [], cityWide: data.cityWide ?? [], error: null };
  } catch {
    return { items: [], cityWide: [], error: 'Không kết nối được máy chủ.' };
  }
}
