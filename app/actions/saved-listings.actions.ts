'use server';

import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';
import { nestFetch } from '@/lib/server/nest-fetch';

export type SavedListingResult = { ok: true } | { ok: false };

const API = () => `${getNestApiBaseUrl()}/listings`;

/** Lưu tin KHÔNG bắt buộc đăng nhập: có token → theo tài khoản; không → theo mã khách ẩn danh (x-visitor-id). */
function headers(visitorId: string): Record<string, string> {
  const h: Record<string, string> = {};
  const token = getAccessToken();
  if (token) h.Authorization = `Bearer ${token}`;
  if (/^[A-Za-z0-9_-]{8,64}$/.test(visitorId)) h['x-visitor-id'] = visitorId;
  return h;
}

/** Id các tin tôi đã lưu trên tài khoản. Chưa đăng nhập → null (khách dùng danh sách trên thiết bị). */
export async function getSavedListingIdsAction(): Promise<string[] | null> {
  const token = getAccessToken();
  if (!token) return null;
  const ids: string[] = [];
  try {
    for (let page = 1; page <= 5; page += 1) {
      const res = await nestFetch(`${API()}/saved?page=${page}&limit=100`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (res.status === 401) return null;
      if (!res.ok) break;
      const data = (await res.json()) as { items?: Array<{ listingId?: string | number }>; totalPages?: number };
      for (const it of data.items ?? []) if (it.listingId != null) ids.push(String(it.listingId));
      if (page >= (Number(data.totalPages) || 1)) break;
    }
  } catch {
    return ids;
  }
  return ids;
}

/** Lưu tin (idempotent phía Nest). */
export async function saveListingAction(listingId: string, visitorId: string): Promise<SavedListingResult> {
  try {
    const res = await nestFetch(`${API()}/${encodeURIComponent(listingId)}/save`, {
      method: 'POST',
      headers: headers(visitorId),
      cache: 'no-store',
    });
    return res.ok ? { ok: true } : { ok: false };
  } catch {
    return { ok: false };
  }
}

/** Bỏ lưu; tin chưa lưu (404) coi như đã xong. */
export async function unsaveListingAction(listingId: string, visitorId: string): Promise<SavedListingResult> {
  try {
    const res = await nestFetch(`${API()}/${encodeURIComponent(listingId)}/save`, {
      method: 'DELETE',
      headers: headers(visitorId),
      cache: 'no-store',
    });
    return res.ok || res.status === 404 ? { ok: true } : { ok: false };
  } catch {
    return { ok: false };
  }
}
