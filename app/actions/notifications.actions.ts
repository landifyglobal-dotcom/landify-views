'use server';

import { clearAccessToken, getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export type AppNotification = {
  id: string;
  userId: string;
  title: string;
  body: string | null;
  type: string | null;
  data: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
};

export type NotificationsPage = {
  items: AppNotification[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  error?: string | null;
};

function getAuthHeaders() {
  const accessToken = getAccessToken();
  if (!accessToken) return null;
  return {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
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
    return (
      normalized.includes('access token expired') ||
      normalized.includes('unauthorized')
    );
  } catch {
    return true;
  }
}

function parseError(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object') return fallback;
  const msg = (payload as { message?: unknown }).message;
  if (Array.isArray(msg)) return String(msg[0] ?? fallback);
  if (typeof msg === 'string' && msg.trim()) return msg;
  return fallback;
}

function mapRow(row: Record<string, unknown>): AppNotification {
  return {
    id: String(row.id ?? ''),
    userId: String(row.userId ?? ''),
    title: String(row.title ?? '').trim() || 'Thông báo',
    body: row.body != null ? String(row.body) : null,
    type: row.type != null ? String(row.type) : null,
    data:
      row.data && typeof row.data === 'object'
        ? (row.data as Record<string, unknown>)
        : null,
    isRead: row.isRead === true,
    createdAt: row.createdAt
      ? new Date(String(row.createdAt)).toISOString()
      : new Date().toISOString(),
  };
}

async function fetchJson<T>(
  path: string,
  init?: RequestInit,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const headers = getAuthHeaders();
  if (!headers) return { ok: false, error: 'Vui lòng đăng nhập lại.' };

  const response = await fetch(`${getNestApiBaseUrl()}${path}`, {
    ...init,
    headers: { ...headers, ...(init?.headers || {}) },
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
      error: parseError(payload, `Lỗi API (${response.status})`),
    };
  }

  return { ok: true, data: payload as T };
}

/** Admin: toàn bộ thông báo hệ thống */
export async function getAdminNotificationsAction(opts?: {
  page?: number;
  limit?: number;
  isRead?: boolean | null;
  userId?: number | null;
}): Promise<NotificationsPage> {
  const qs = new URLSearchParams({
    page: String(opts?.page ?? 1),
    limit: String(opts?.limit ?? 30),
  });
  if (opts?.isRead === true) qs.set('isRead', 'true');
  if (opts?.isRead === false) qs.set('isRead', 'false');
  if (opts?.userId) qs.set('userId', String(opts.userId));

  const result = await fetchJson<{
    items?: Array<Record<string, unknown>>;
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
  }>(`/admin/listings/notifications?${qs.toString()}`);

  if (!result.ok) {
    return {
      items: [],
      total: 0,
      page: 1,
      limit: opts?.limit ?? 30,
      totalPages: 1,
      error: result.error,
    };
  }

  const items = (result.data.items || []).map(mapRow);
  return {
    items,
    total: Number(result.data.total) || items.length,
    page: Number(result.data.page) || 1,
    limit: Number(result.data.limit) || opts?.limit || 30,
    totalPages: Number(result.data.totalPages) || 1,
    error: null,
  };
}

export async function markAdminNotificationReadAction(
  id: string,
): Promise<{ error: string | null; message: string | null }> {
  const result = await fetchJson(
    `/admin/listings/notifications/${encodeURIComponent(id)}/read`,
    { method: 'PATCH' },
  );
  if (!result.ok) return { error: result.error, message: null };
  revalidatePath('/admin/notifications');
  return { error: null, message: `Đã đánh dấu đã đọc #${id}.` };
}

/** User: thông báo của tôi */
export async function getMyNotificationsAction(opts?: {
  page?: number;
  limit?: number;
  isRead?: boolean | null;
}): Promise<NotificationsPage> {
  const qs = new URLSearchParams({
    page: String(opts?.page ?? 1),
    limit: String(opts?.limit ?? 30),
  });
  if (opts?.isRead === true) qs.set('isRead', 'true');
  if (opts?.isRead === false) qs.set('isRead', 'false');

  const result = await fetchJson<{
    items?: Array<Record<string, unknown>>;
    total?: number;
    page?: number;
    limit?: number;
    totalPages?: number;
  }>(`/notifications/me?${qs.toString()}`);

  if (!result.ok) {
    return {
      items: [],
      total: 0,
      page: 1,
      limit: opts?.limit ?? 30,
      totalPages: 1,
      error: result.error,
    };
  }

  const items = (result.data.items || []).map(mapRow);
  return {
    items,
    total: Number(result.data.total) || items.length,
    page: Number(result.data.page) || 1,
    limit: Number(result.data.limit) || opts?.limit || 30,
    totalPages: Number(result.data.totalPages) || 1,
    error: null,
  };
}

export async function getMyUnreadNotificationCountAction(): Promise<number> {
  const result = await fetchJson<{ unread?: number }>(
    '/notifications/me/unread-count',
  );
  if (!result.ok) return 0;
  return Number(result.data.unread) || 0;
}

/** Đánh dấu đã đọc toàn bộ thông báo của chính người đang đăng nhập. */
export async function markAllMyNotificationsReadAction(opts?: {
  revalidate?: boolean;
}): Promise<{ error: string | null }> {
  const result = await fetchJson('/notifications/me/read-all', { method: 'PATCH' });
  if (!result.ok) return { error: result.error };
  if (opts?.revalidate !== false) {
    revalidatePath('/dashboard/notifications');
    revalidatePath('/admin/notifications');
    revalidatePath('/dashboard');
  }
  return { error: null };
}

export type AdminReviewCounts = {
  pendingListings: number;
  pendingReports: number;
  unreadNotifications: number;
};

/** Số việc đang chờ admin — đếm từ hàng đợi thật, không phụ thuộc thông báo đã đọc hay chưa. */
export async function getAdminReviewCountsAction(): Promise<AdminReviewCounts> {
  const [listings, reports, unreadNotifications] = await Promise.all([
    fetchJson<{ total?: number }>('/admin/listings?status=pending&source=user&page=1&limit=1'),
    fetchJson<{ total?: number }>('/admin/listings/reports?status=pending&page=1&limit=1'),
    getMyUnreadNotificationCountAction(),
  ]);
  return {
    pendingListings: listings.ok ? Number(listings.data.total) || 0 : 0,
    pendingReports: reports.ok ? Number(reports.data.total) || 0 : 0,
    unreadNotifications,
  };
}

export async function markMyNotificationReadAction(
  id: string,
  opts?: { revalidate?: boolean },
): Promise<{ error: string | null; message: string | null }> {
  const result = await fetchJson(
    `/notifications/${encodeURIComponent(id)}/read`,
    { method: 'PATCH' },
  );
  if (!result.ok) return { error: result.error, message: null };
  if (opts?.revalidate !== false) {
    revalidatePath('/dashboard/notifications');
    revalidatePath('/dashboard');
  }
  return { error: null, message: null };
}
