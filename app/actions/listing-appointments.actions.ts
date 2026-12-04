'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { getMyProfile } from '@/app/actions/profile.actions';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  TURNSTILE_MISSING_MESSAGE,
  isTurnstileRejection,
  turnstileForwardHeaders,
} from '@/lib/turnstile.server';
import { revalidatePath } from 'next/cache';

export type AppointmentStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'expired';

export type ListingAppointment = {
  id: string;
  listingId: string;
  listingTitle: string | null;
  listingCode: string | null;
  listingSlug: string | null;
  listingAddress: string | null;
  roomLabel: string | null;
  fullName: string;
  phone: string;
  scheduledAt: string;
  status: AppointmentStatus;
  /** Khách lẻ không có tài khoản nên không nhận được thông báo */
  isGuest: boolean;
};

export type AppointmentsPage = {
  items: ListingAppointment[];
  total: number;
  page: number;
  totalPages: number;
  error: string | null;
};

export type AppointmentZoneOption = {
  id: string;
  code: string;
  name: string | null;
  rooms: Array<{ id: string; code: string; floor: number | null }>;
};

export type AppointmentFormData =
  | {
      ok: true;
      isOwner: boolean;
      isMultiZone: boolean;
      zones: AppointmentZoneOption[];
      fullName: string;
      phone: string;
    }
  | { ok: false; error: string };

export type CreateAppointmentResult =
  | { ok: true }
  | { ok: false; error: string; turnstile?: boolean };

const API = () => `${getNestApiBaseUrl()}/listing-appointments`;

function errorMessage(payload: unknown, fallback: string) {
  const msg = (payload as { message?: unknown } | null)?.message;
  if (Array.isArray(msg)) return String(msg[0] ?? fallback);
  return typeof msg === 'string' && msg.trim() ? msg : fallback;
}

async function callApi(path: string, init?: RequestInit) {
  // Khách lẻ không có token: API đặt lịch vẫn nhận, API quản lý sẽ trả 401
  const token = getAccessToken();
  const res = await nestFetch(`${API()}${path}`, {
    ...init,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });
  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  return { status: res.status, ok: res.ok, payload };
}

/** Bỏ hậu tố khu "id~A" của tin hiển thị theo khu trên bản đồ. */
function baseListingId(listingId: string) {
  return String(listingId || '').split('~')[0].trim();
}

export async function getAppointmentFormDataAction(listingId: string): Promise<AppointmentFormData> {
  const id = baseListingId(listingId);
  if (!/^\d+$/.test(id)) return { ok: false, error: 'Tin đăng không hợp lệ.' };
  try {
    const [res, profile] = await Promise.all([callApi(`/options/${id}`), getMyProfile()]);
    if (!res.ok) {
      return { ok: false, error: errorMessage(res.payload, 'Không tải được thông tin đặt lịch.') };
    }
    const data = res.payload as {
      isOwner?: boolean;
      isMultiZone?: boolean;
      zones?: AppointmentZoneOption[];
    };
    return {
      ok: true,
      isOwner: data.isOwner === true,
      isMultiZone: data.isMultiZone === true,
      zones: (data.zones ?? []).map((zone) => ({
        ...zone,
        id: String(zone.id),
        rooms: zone.rooms.map((room) => ({ ...room, id: String(room.id) })),
      })),
      fullName: profile?.fullname?.trim() ?? '',
      phone: profile?.phone?.trim() ?? '',
    };
  } catch {
    return { ok: false, error: 'Không kết nối được máy chủ.' };
  }
}

export async function createAppointmentAction(
  input: {
    listingId: string;
    roomId?: string | null;
    fullName: string;
    phone: string;
    scheduledAt: string;
  },
  turnstileToken: string | null,
): Promise<CreateAppointmentResult> {
  if (!turnstileToken?.trim()) {
    return { ok: false, error: TURNSTILE_MISSING_MESSAGE, turnstile: true };
  }
  try {
    const res = await callApi('', {
      method: 'POST',
      headers: turnstileForwardHeaders(turnstileToken),
      body: JSON.stringify({
        listingId: baseListingId(input.listingId),
        ...(input.roomId ? { roomId: input.roomId } : {}),
        fullName: input.fullName,
        phone: input.phone,
        scheduledAt: input.scheduledAt,
      }),
    });
    if (res.ok) {
      revalidatePath('/dashboard/lich-hen');
      return { ok: true };
    }
    if (isTurnstileRejection(res.status, res.payload)) {
      return { ok: false, error: 'Xác minh chống robot chưa thành công, vui lòng xác minh lại.', turnstile: true };
    }
    if (res.status === 429) {
      return { ok: false, error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.' };
    }
    return { ok: false, error: errorMessage(res.payload, 'Không đặt được lịch hẹn.') };
  } catch {
    return { ok: false, error: 'Không kết nối được máy chủ.' };
  }
}

export async function getAppointmentsAction(
  tab: 'received' | 'mine',
  page = 1,
): Promise<AppointmentsPage> {
  const empty = { items: [], total: 0, page: 1, totalPages: 1 };
  try {
    const res = await callApi(`/${tab}?page=${page}&limit=20`);
    if (!res.ok) {
      return { ...empty, error: errorMessage(res.payload, 'Không tải được lịch hẹn.') };
    }
    const data = res.payload as Omit<AppointmentsPage, 'error'>;
    return {
      items: (data.items ?? []).map((item) => ({ ...item, id: String(item.id) })),
      total: Number(data.total) || 0,
      page: Number(data.page) || 1,
      totalPages: Number(data.totalPages) || 1,
      error: null,
    };
  } catch {
    return { ...empty, error: 'Không kết nối được máy chủ.' };
  }
}

async function patchAppointment(path: string, body?: unknown) {
  try {
    const res = await callApi(path, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : '{}',
    });
    if (!res.ok) return { error: errorMessage(res.payload, 'Không cập nhật được lịch hẹn.') };
    revalidatePath('/dashboard/lich-hen');
    return { error: null };
  } catch {
    return { error: 'Không kết nối được máy chủ.' };
  }
}

export async function setAppointmentStatusAction(id: string, status: 'confirmed' | 'rejected') {
  return patchAppointment(`/${encodeURIComponent(id)}/status`, { status });
}

export async function cancelAppointmentAction(id: string) {
  return patchAppointment(`/${encodeURIComponent(id)}/cancel`);
}
