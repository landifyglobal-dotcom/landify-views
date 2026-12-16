'use server';

import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { ROOM_TYPE_OPTIONS } from '@/lib/user-listings';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export type RoomTypeFormState = {
  error: string | null;
  message: string | null;
};

export type NestRoomType = {
  id: number;
  name: string;
  description: string | null;
  isActive: boolean;
};

const INITIAL: RoomTypeFormState = { error: null, message: null };
const ADMIN_API = `${getNestApiBaseUrl()}/admin/listings/room-types`;
const PUBLIC_API = `${getNestApiBaseUrl()}/listings/room-types`;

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

function parseErrorMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const msg = (payload as { message?: unknown }).message;
  if (Array.isArray(msg)) return String(msg[0] ?? fallback);
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

async function apiJson<T>(
  url: string,
  init?: RequestInit & { auth?: boolean },
): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  const useAuth = init?.auth !== false;
  const headers = useAuth ? getAuthHeaders(true) : { 'Content-Type': 'application/json' };
  if (useAuth && !headers) {
    return { ok: false, error: 'Vui lòng đăng nhập lại.', status: 401 };
  }

  const response = await fetch(url, {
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

function revalidateRoomTypePaths() {
  revalidatePath('/admin/room-types');
  revalidatePath('/dashboard/tin-dang');
}

function normalizeRoomTypes(raw: unknown): NestRoomType[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const row = item as Record<string, unknown>;
      const id = Number(row.id);
      const name = String(row.name ?? '').trim();
      if (!Number.isFinite(id) || !name) return null;
      return {
        id,
        name,
        description: row.description != null ? String(row.description) : null,
        isActive: row.isActive !== false,
      } satisfies NestRoomType;
    })
    .filter((item): item is NestRoomType => item != null)
    .sort((a, b) => a.id - b.id);
}

/** Admin: toàn bộ loại phòng */
export async function getAdminRoomTypesAction(): Promise<NestRoomType[]> {
  const result = await apiJson<unknown>(ADMIN_API);
  if (!result.ok) return [];
  return normalizeRoomTypes(result.data);
}

/** Form đăng tin: chỉ loại đang bật */
export async function getRoomTypesForListingForm(): Promise<string[]> {
  const result = await apiJson<unknown>(PUBLIC_API, { auth: false });
  if (!result.ok) return [...ROOM_TYPE_OPTIONS];
  const names = normalizeRoomTypes(result.data)
    .filter((item) => item.isActive)
    .map((item) => item.name);
  return names.length > 0 ? names : [...ROOM_TYPE_OPTIONS];
}

/** Loại phòng đang bật (id + tên) cho bộ lọc danh sách */
export async function getRoomTypeFilterOptions(): Promise<Array<{ id: number; name: string }>> {
  const result = await apiJson<unknown>(PUBLIC_API, { auth: false });
  if (!result.ok) return [];
  return normalizeRoomTypes(result.data)
    .filter((item) => item.isActive)
    .map(({ id, name }) => ({ id, name }));
}

export async function createRoomTypeAction(
  _prev: RoomTypeFormState,
  formData: FormData,
): Promise<RoomTypeFormState> {
  const name = asTrimmed(formData, 'name');
  if (!name) return { error: 'Vui lòng nhập tên loại phòng.', message: null };
  const result = await apiJson(ADMIN_API, {
    method: 'POST',
    body: JSON.stringify({
      name,
      description: asTrimmed(formData, 'description') || undefined,
      isActive: asBool(formData, 'isActive', true),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateRoomTypePaths();
  return { error: null, message: `Đã thêm loại phòng “${name}”.` };
}

export async function updateRoomTypeAction(
  _prev: RoomTypeFormState,
  formData: FormData,
): Promise<RoomTypeFormState> {
  const id = Number(asTrimmed(formData, 'id'));
  if (!Number.isFinite(id) || id < 1) {
    return { error: 'Thiếu mã loại phòng.', message: null };
  }
  const name = asTrimmed(formData, 'name');
  if (!name) return { error: 'Vui lòng nhập tên loại phòng.', message: null };
  const result = await apiJson(`${ADMIN_API}/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      name,
      description: asTrimmed(formData, 'description') || null,
      isActive: asBool(formData, 'isActive', true),
    }),
  });
  if (!result.ok) return { error: result.error, message: null };
  revalidateRoomTypePaths();
  return { error: null, message: `Đã cập nhật “${name}”.` };
}

export async function deleteRoomTypeAction(formData: FormData): Promise<RoomTypeFormState> {
  const id = Number(asTrimmed(formData, 'id'));
  if (!Number.isFinite(id) || id < 1) {
    return { error: 'Thiếu mã loại phòng.', message: null };
  }
  const result = await apiJson(`${ADMIN_API}/${id}`, { method: 'DELETE' });
  if (!result.ok) return { error: result.error, message: null };
  revalidateRoomTypePaths();
  return { error: null, message: 'Đã xóa loại phòng.' };
}
