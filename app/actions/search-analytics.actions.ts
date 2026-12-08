'use server';

import { nestFetch } from '@/lib/server/nest-fetch';
import { getAccessToken } from '@/lib/cookies';
import { getNestApiBaseUrl } from '@/lib/nest-api';

const API = getNestApiBaseUrl();

export type SearchFiltersPayload = {
  /** Mã phường (bản đồ) hoặc tên phường (trang danh sách) */
  ward?: string;
  /** Tên phường — bản đồ gửi kèm để backend khớp được với tin chỉ có tên phường */
  wardName?: string;
  roomTypes?: string[];
  priceMin?: number;
  priceMax?: number;
  areaMin?: number;
  amenities?: string[];
  serviceFeeFilter?: string;
  q?: string;
  pin?: { lat: number; lng: number; radiusKm: number } | null;
  polygon?: unknown;
};

export type LogSearchEventInput = {
  anonymousId: string;
  surface: 'map' | 'browse' | 'detail';
  eventType?:
    | 'filter_apply'
    | 'query'
    | 'pin'
    | 'polygon'
    | 'result_click'
    | 'detail_view';
  filters?: SearchFiltersPayload;
  resultCount?: number;
  clickedListingId?: string | number;
  sessionId?: string | number;
};

export type SuggestedListingItem = {
  id: string;
  code?: string;
  slug?: string;
  title: string;
  price?: string | number | null;
  area?: string | number | null;
  address?: string | null;
  coverImage?: string | null;
  postedAt?: string | null;
  interestScore?: number;
  roomType?: { id?: number; name?: string } | null;
  isExpired?: boolean;
  /** Loại người đăng (moi_gioi / chu_nha / khach…) + đã xác minh — dựng nhãn môi giới trên thẻ */
  posterType?: string | null;
  isVerified?: boolean;
};

export async function logSearchEventAction(
  input: LogSearchEventInput,
): Promise<{ ok: boolean; sessionId?: string; error?: string }> {
  const anonymousId = String(input.anonymousId || '').trim();
  if (!anonymousId) return { ok: false, error: 'missing_anonymous_id' };

  // accountId do backend lấy từ JWT đã xác thực — không tự gửi
  const token = getAccessToken();

  try {
    const response = await nestFetch(`${API}/analytics/search-events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({
        anonymousId,
        surface: input.surface,
        eventType: input.eventType || 'filter_apply',
        filters: input.filters || {},
        resultCount: input.resultCount,
        clickedListingId: input.clickedListingId
          ? Number(input.clickedListingId)
          : undefined,
        sessionId: input.sessionId ? Number(input.sessionId) : undefined,
      }),
      cache: 'no-store',
    });
    if (!response.ok) {
      return { ok: false, error: `http_${response.status}` };
    }
    const data = (await response.json()) as { sessionId?: string };
    return { ok: true, sessionId: data.sessionId ? String(data.sessionId) : undefined };
  } catch {
    return { ok: false, error: 'network' };
  }
}

export async function getSuggestedListingsAction(params: {
  anonymousId: string;
  limit?: number;
  excludeListingId?: string | number;
  seedWard?: string;
  seedRoomType?: string;
  seedPrice?: number;
  seedArea?: number;
  /** Toạ độ tin đang xem */
  seedLat?: number;
  seedLng?: number;
  /** Id tin yêu thích lưu ở thiết bị */
  favoriteIds?: string[];
}): Promise<{ items: SuggestedListingItem[]; reason?: string }> {
  const anonymousId = String(params.anonymousId || '').trim();
  if (!anonymousId) return { items: [], reason: 'missing_anonymous_id' };

  const token = getAccessToken();
  const qs = new URLSearchParams({
    anonymousId,
    limit: String(params.limit ?? 12),
  });
  if (params.excludeListingId != null && String(params.excludeListingId).trim()) {
    qs.set('excludeListingId', String(params.excludeListingId));
  }
  if (params.seedWard?.trim()) qs.set('seedWard', params.seedWard.trim());
  if (params.seedRoomType?.trim()) qs.set('seedRoomType', params.seedRoomType.trim());
  if (params.seedPrice != null && Number.isFinite(params.seedPrice)) {
    qs.set('seedPrice', String(params.seedPrice));
  }
  if (params.seedArea != null && Number.isFinite(params.seedArea)) {
    qs.set('seedArea', String(params.seedArea));
  }
  if (
    params.seedLat != null &&
    params.seedLng != null &&
    Number.isFinite(params.seedLat) &&
    Number.isFinite(params.seedLng)
  ) {
    qs.set('seedLat', String(params.seedLat));
    qs.set('seedLng', String(params.seedLng));
  }
  const favoriteIds = (params.favoriteIds || [])
    .map((id) => String(id).trim())
    .filter((id) => /^\d+$/.test(id))
    .slice(0, 50);
  if (favoriteIds.length) qs.set('favoriteIds', favoriteIds.join(','));

  try {
    const response = await nestFetch(`${API}/listings/suggested?${qs}`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: 'no-store',
    });
    if (!response.ok) return { items: [], reason: `http_${response.status}` };
    const data = (await response.json()) as {
      items?: SuggestedListingItem[];
      reason?: string;
    };
    return {
      items: Array.isArray(data.items) ? data.items : [],
      reason: data.reason,
    };
  } catch {
    return { items: [], reason: 'network' };
  }
}
