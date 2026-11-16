'use client';

import { useCallback, useEffect, useRef } from 'react';
import {
  logSearchEventAction,
  type SearchFiltersPayload,
} from '@/app/actions/search-analytics.actions';

const ANON_KEY = 'landifi-search-anon-id';
/** Cùng key với nút yêu thích ở bản đồ / danh sách / chi tiết */
const FAVORITES_STORAGE_KEY = 'landifi-map-favorites';

/** Id tin yêu thích lưu ở thiết bị — gửi kèm khi xin gợi ý (tín hiệu quan tâm mạnh). */
export function readFavoriteListingIds(limit = 50): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    // Mới thêm nằm cuối mảng → lấy các id gần nhất
    return parsed
      .map((id) => String(id).trim())
      .filter((id) => /^\d+$/.test(id))
      .slice(-limit);
  } catch {
    return [];
  }
}
const SESSION_KEY = 'landifi-search-session-id';

function createAnonymousId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `anon_${crypto.randomUUID()}`;
  }
  return `anon_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateSearchAnonymousId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(ANON_KEY);
    if (existing) return existing;
    const next = createAnonymousId();
    window.localStorage.setItem(ANON_KEY, next);
    return next;
  } catch {
    return createAnonymousId();
  }
}

function readSessionId(): string | undefined {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) || undefined;
  } catch {
    return undefined;
  }
}

function writeSessionId(id: string) {
  try {
    window.sessionStorage.setItem(SESSION_KEY, id);
  } catch {
    // ignore
  }
}

export type SearchFilterDefaults = {
  priceMin?: number;
  priceMax?: number;
};

/**
 * Bỏ các giá trị bộ lọc mặc định / rỗng trước khi ghi nhận,
 * để hồ sơ quan tâm chỉ phản ánh lựa chọn thật của người dùng.
 */
export function compactSearchFilters(
  filters: SearchFiltersPayload | undefined,
  defaults: SearchFilterDefaults = {},
): SearchFiltersPayload {
  if (!filters) return {};
  const out: SearchFiltersPayload = {};
  if (filters.ward && filters.ward !== 'all') {
    out.ward = filters.ward;
    if (filters.wardName?.trim()) out.wardName = filters.wardName.trim();
  }
  if (filters.roomTypes?.length) out.roomTypes = filters.roomTypes;
  if (filters.amenities?.length) out.amenities = filters.amenities;
  if (filters.serviceFeeFilter && filters.serviceFeeFilter !== 'all') {
    out.serviceFeeFilter = filters.serviceFeeFilter;
  }
  if (filters.q?.trim()) out.q = filters.q.trim();
  const priceIsDefault =
    (filters.priceMin ?? defaults.priceMin) === defaults.priceMin &&
    (filters.priceMax ?? defaults.priceMax) === defaults.priceMax;
  if (!priceIsDefault) {
    if (filters.priceMin != null && filters.priceMin !== defaults.priceMin) {
      out.priceMin = filters.priceMin;
    }
    if (filters.priceMax != null && filters.priceMax !== defaults.priceMax) {
      out.priceMax = filters.priceMax;
    }
    // Chỉ đổi một đầu: giữ cả khoảng để backend tính đúng dải giá
    if (out.priceMin != null || out.priceMax != null) {
      if (filters.priceMin != null) out.priceMin = filters.priceMin;
      // "Không giới hạn trên" (MAX_SAFE_INTEGER) không phải lựa chọn giá → không gửi
      if (filters.priceMax != null && filters.priceMax < Number.MAX_SAFE_INTEGER) {
        out.priceMax = filters.priceMax;
      }
    }
  }
  if (filters.areaMin && filters.areaMin > 0) out.areaMin = filters.areaMin;
  if (filters.pin) out.pin = filters.pin;
  if (filters.polygon) out.polygon = filters.polygon;
  return out;
}

/** Ghi nhận xem chi tiết tin — dùng cho trang tin đăng chi tiết. */
export function useListingDetailAnalytics() {
  useEffect(() => {
    getOrCreateSearchAnonymousId();
  }, []);

  const logDetailView = useCallback(
    (listingId: string | number, filters?: SearchFiltersPayload) => {
      const anonymousId = getOrCreateSearchAnonymousId();
      if (!anonymousId) return;
      void logSearchEventAction({
        anonymousId,
        surface: 'detail',
        eventType: 'detail_view',
        filters,
        clickedListingId: listingId,
        sessionId: readSessionId(),
      }).then((res) => {
        if (res.ok && res.sessionId) writeSessionId(res.sessionId);
      });
    },
    [],
  );

  const logClick = useCallback((listingId: string | number) => {
    const anonymousId = getOrCreateSearchAnonymousId();
    if (!anonymousId) return;
    void logSearchEventAction({
      anonymousId,
      surface: 'detail',
      eventType: 'result_click',
      clickedListingId: listingId,
      sessionId: readSessionId(),
    }).then((res) => {
      if (res.ok && res.sessionId) writeSessionId(res.sessionId);
    });
  }, []);

  return { logDetailView, logClick };
}

/** Ghi nhận bộ lọc tìm kiếm (debounce) — dùng cho map / browse. */
export function useSearchAnalyticsLogger(
  surface: 'map' | 'browse',
  defaults: SearchFilterDefaults = {},
) {
  const timerRef = useRef<number | null>(null);
  const lastKeyRef = useRef('');
  const defaultPriceMin = defaults.priceMin;
  const defaultPriceMax = defaults.priceMax;

  useEffect(() => {
    getOrCreateSearchAnonymousId();
  }, []);

  const logFilters = useCallback(
    (rawFilters: SearchFiltersPayload, resultCount?: number, eventType: 'filter_apply' | 'query' | 'pin' | 'polygon' = 'filter_apply') => {
      const filters = compactSearchFilters(rawFilters, {
        priceMin: defaultPriceMin,
        priceMax: defaultPriceMax,
      });
      // Không có lựa chọn nào của người dùng (vd. mới mở trang) → không ghi
      if (Object.keys(filters).length === 0) return;
      const key = JSON.stringify({ filters, resultCount, eventType });
      if (key === lastKeyRef.current) return;
      lastKeyRef.current = key;

      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        const anonymousId = getOrCreateSearchAnonymousId();
        if (!anonymousId) return;
        void logSearchEventAction({
          anonymousId,
          surface,
          eventType,
          filters,
          resultCount,
          sessionId: readSessionId(),
        }).then((res) => {
          if (res.ok && res.sessionId) writeSessionId(res.sessionId);
        });
      }, 700);
    },
    [surface, defaultPriceMin, defaultPriceMax],
  );

  const logClick = useCallback(
    (listingId: string | number, filters?: SearchFiltersPayload) => {
      const anonymousId = getOrCreateSearchAnonymousId();
      if (!anonymousId) return;
      void logSearchEventAction({
        anonymousId,
        surface,
        eventType: 'result_click',
        filters: compactSearchFilters(filters, {
          priceMin: defaultPriceMin,
          priceMax: defaultPriceMax,
        }),
        clickedListingId: listingId,
        sessionId: readSessionId(),
      }).then((res) => {
        if (res.ok && res.sessionId) writeSessionId(res.sessionId);
      });
    },
    [surface, defaultPriceMin, defaultPriceMax],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return { logFilters, logClick };
}
