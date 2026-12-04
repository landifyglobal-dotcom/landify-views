'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { revalidatePath } from 'next/cache';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { getMyUserListing } from '@/app/actions/user-listings.actions';
import {
  mapNestZone,
  type ListingDisplayMode,
  type ListingRoomStatus,
  type ListingZoneItem,
} from '@/lib/listing-zones';

const API = `${getNestApiBaseUrl()}/listings`;

export type ListingZonesState = {
  listingId: string;
  isMultiZone: boolean;
  displayMode: ListingDisplayMode;
  canUseMultiZone: boolean;
  totalRooms: number | null;
  vacantRooms: number | null;
  roomsUpdatedAt: string | null;
  zones: ListingZoneItem[];
};

export type ZoneActionResult =
  | { ok: true; state: ListingZonesState; message?: string }
  | { ok: false; error: string };

export type ZoneInput = {
  code?: string;
  name?: string | null;
  roomTypeId?: number | null;
  price?: number | null;
  area?: number | null;
  deposit?: number | null;
  description?: string | null;
  images?: string[];
  isActive?: boolean;
  sortOrder?: number;
};

export type GenerateRoomsInput = {
  prefix?: string;
  start: number;
  count: number;
  floor?: number;
  status?: ListingRoomStatus;
};

function parseError(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const msg = (payload as { message?: unknown }).message;
  if (Array.isArray(msg)) return String(msg[0] ?? fallback);
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

async function call(
  path: string,
  init: { method: string; body?: unknown },
): Promise<{ ok: true; data: unknown } | { ok: false; error: string }> {
  const token = getAccessToken();
  if (!token) return { ok: false, error: 'Vui lòng đăng nhập lại.' };
  try {
    const response = await nestFetch(`${API}${path}`, {
      method: init.method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: 'no-store',
    });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    if (!response.ok) {
      return { ok: false, error: parseError(payload, `Lỗi API (${response.status})`) };
    }
    return { ok: true, data: payload };
  } catch {
    return { ok: false, error: 'Không kết nối được máy chủ.' };
  }
}

function toState(raw: unknown): ListingZonesState {
  const row = (raw || {}) as Record<string, unknown>;
  return {
    listingId: String(row.listingId ?? ''),
    isMultiZone: row.isMultiZone === true,
    displayMode: row.displayMode === 'zone' ? 'zone' : 'point',
    canUseMultiZone: row.canUseMultiZone === true,
    totalRooms: row.totalRooms == null ? null : Number(row.totalRooms),
    vacantRooms: row.vacantRooms == null ? null : Number(row.vacantRooms),
    roomsUpdatedAt: row.roomsUpdatedAt ? String(row.roomsUpdatedAt) : null,
    zones: Array.isArray(row.zones)
      ? (row.zones as Record<string, unknown>[]).map(mapNestZone)
      : [],
  };
}

function refresh(listingId: string) {
  revalidatePath(`/dashboard/tin-dang/${listingId}`);
  revalidatePath('/tin-dang-tro');
  revalidatePath('/maps');
}

async function stateResult(
  listingId: string,
  res: { ok: true; data: unknown } | { ok: false; error: string },
  message?: string,
): Promise<ZoneActionResult> {
  if (!res.ok) return res;
  refresh(listingId);
  // Một số endpoint (sửa / xoá phòng) không trả cả trạng thái → tải lại
  const data = res.data as Record<string, unknown> | null;
  if (data && Array.isArray(data.zones)) return { ok: true, state: toState(data), message };
  const fresh = await getListingZonesAction(listingId);
  return fresh.ok ? { ...fresh, message } : fresh;
}

const idOk = (v: string | number) => /^\d+$/.test(String(v));

/**
 * API không nhận URL ảnh: đổi ảnh khu (URL chọn trong ảnh của tin) → id ảnh (listing_images.id).
 * Ảnh chưa lưu vào tin (vừa tải, chưa bấm lưu tin) chưa có id → bỏ qua.
 */
async function withImageIds<T extends ZoneInput>(
  listingId: string,
  input: T,
): Promise<Omit<T, 'images'> & { imageIds?: string[] }> {
  const { images, ...rest } = input;
  if (images === undefined) return rest;
  const listing = await getMyUserListing(listingId);
  const idByUrl = new Map(
    (listing?.imageItems ?? []).filter((i) => i.id).map((i) => [i.url.trim(), i.id as string]),
  );
  const imageIds = images
    .map((url) => idByUrl.get(String(url).trim()))
    .filter((id): id is string => Boolean(id));
  return { ...rest, imageIds };
}

export async function getListingZonesAction(listingId: string): Promise<ZoneActionResult> {
  if (!idOk(listingId)) return { ok: false, error: 'Tin không hợp lệ' };
  const res = await call(`/${listingId}/zones`, { method: 'GET' });
  return res.ok ? { ok: true, state: toState(res.data) } : res;
}

export async function updateZoneSettingsAction(
  listingId: string,
  input: { isMultiZone?: boolean; displayMode?: ListingDisplayMode },
): Promise<ZoneActionResult> {
  if (!idOk(listingId)) return { ok: false, error: 'Tin không hợp lệ' };
  const res = await call(`/${listingId}/zone-settings`, { method: 'PATCH', body: input });
  return stateResult(listingId, res, 'Đã lưu cài đặt');
}

export async function createZoneAction(
  listingId: string,
  input: ZoneInput & { generate?: GenerateRoomsInput },
): Promise<ZoneActionResult> {
  if (!idOk(listingId)) return { ok: false, error: 'Tin không hợp lệ' };
  const { generate, ...zoneInput } = input;
  const zone = await withImageIds(listingId, zoneInput);
  const res = await call(`/${listingId}/zones`, {
    method: 'POST',
    body: { ...zone, ...(generate && generate.count > 0 ? { rooms: { generate } } : {}) },
  });
  return stateResult(listingId, res, 'Đã thêm khu');
}

export async function updateZoneAction(
  listingId: string,
  zoneId: string,
  input: ZoneInput,
): Promise<ZoneActionResult> {
  if (!idOk(listingId) || !idOk(zoneId)) return { ok: false, error: 'Khu không hợp lệ' };
  const res = await call(`/${listingId}/zones/${zoneId}`, {
    method: 'PATCH',
    body: await withImageIds(listingId, input),
  });
  return stateResult(listingId, res, 'Đã lưu khu');
}

export async function removeZoneAction(listingId: string, zoneId: string): Promise<ZoneActionResult> {
  if (!idOk(listingId) || !idOk(zoneId)) return { ok: false, error: 'Khu không hợp lệ' };
  const res = await call(`/${listingId}/zones/${zoneId}`, { method: 'DELETE' });
  return stateResult(listingId, res, 'Đã xoá khu');
}

export async function addRoomsAction(
  listingId: string,
  zoneId: string,
  input: { codes?: string[]; generate?: GenerateRoomsInput },
): Promise<ZoneActionResult> {
  if (!idOk(listingId) || !idOk(zoneId)) return { ok: false, error: 'Khu không hợp lệ' };
  const res = await call(`/${listingId}/zones/${zoneId}/rooms`, { method: 'POST', body: input });
  const created =
    res.ok && res.data && typeof res.data === 'object'
      ? Number((res.data as { created?: unknown }).created) || 0
      : 0;
  return stateResult(listingId, res, created ? `Đã thêm ${created} phòng` : 'Không có phòng mới (trùng mã)');
}

export async function setRoomsStatusAction(
  listingId: string,
  roomIds: string[],
  status: ListingRoomStatus,
): Promise<ZoneActionResult> {
  const ids = roomIds.filter(idOk).map(Number);
  if (!idOk(listingId) || !ids.length) return { ok: false, error: 'Chưa chọn phòng' };
  const res = await call(`/${listingId}/rooms/status`, {
    method: 'PATCH',
    body: { roomIds: ids, status },
  });
  return stateResult(listingId, res);
}

export async function updateRoomAction(
  listingId: string,
  roomId: string,
  input: { code?: string; floor?: number | null; price?: number | null; note?: string | null },
): Promise<ZoneActionResult> {
  if (!idOk(listingId) || !idOk(roomId)) return { ok: false, error: 'Phòng không hợp lệ' };
  const res = await call(`/${listingId}/rooms/${roomId}`, { method: 'PATCH', body: input });
  return stateResult(listingId, res, 'Đã lưu phòng');
}

export async function removeRoomAction(listingId: string, roomId: string): Promise<ZoneActionResult> {
  if (!idOk(listingId) || !idOk(roomId)) return { ok: false, error: 'Phòng không hợp lệ' };
  const res = await call(`/${listingId}/rooms/${roomId}`, { method: 'DELETE' });
  return stateResult(listingId, res, 'Đã xoá phòng');
}

/** Loại phòng đang bật — dùng cho form khu */
export async function getZoneRoomTypesAction(): Promise<Array<{ id: number; name: string }>> {
  try {
    const response = await nestFetch(`${API}/room-types`, { cache: 'no-store' });
    if (!response.ok) return [];
    const rows = (await response.json()) as Array<{ id?: unknown; name?: unknown; isActive?: unknown }>;
    return (Array.isArray(rows) ? rows : [])
      .filter((r) => r.isActive !== false && Number.isFinite(Number(r.id)) && String(r.name ?? '').trim())
      .map((r) => ({ id: Number(r.id), name: String(r.name).trim() }));
  } catch {
    return [];
  }
}
