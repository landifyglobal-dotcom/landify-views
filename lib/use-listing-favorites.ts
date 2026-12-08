'use client';

import {
  getSavedListingIdsAction,
  saveListingAction,
  unsaveListingAction,
} from '@/app/actions/saved-listings.actions';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Danh sách tin đã lưu trên thiết bị (khách dùng làm nguồn chính; người đã đăng nhập dùng làm bản sao đọc nhanh). */
export const FAVORITES_CACHE_KEY = 'landifi-map-favorites';
const VISITOR_KEY = 'landify-visitor-id';
const BACKFILL_KEY = 'landify-favorites-synced';

const isServerId = (id: string) => /^\d+$/.test(id);

function readCache(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeCache(ids: string[]) {
  try {
    window.localStorage.setItem(FAVORITES_CACHE_KEY, JSON.stringify(ids));
  } catch {
    /* ignore */
  }
}

/** Mã khách ẩn danh (ổn định theo trình duyệt) — để tin khách lưu vẫn được tính vào "lượt quan tâm" của chủ tin. */
function getVisitorId(): string {
  try {
    let id = window.localStorage.getItem(VISITOR_KEY) || '';
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return '';
  }
}

/**
 * Tin yêu thích: KHÔNG bắt buộc đăng nhập.
 * - Khách: lưu trên thiết bị và báo lên Nest bằng mã khách ẩn danh để chủ tin thấy "lượt quan tâm".
 * - Đã đăng nhập: lưu theo tài khoản (đồng bộ nhiều thiết bị); tin đã lưu khi còn là khách được chuyển sang tài khoản.
 */
export function useListingFavorites(isLoggedIn: boolean) {
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const idsRef = useRef<string[]>([]);
  idsRef.current = favoriteIds;

  useEffect(() => {
    let cancelled = false;
    const local = readCache();
    setFavoriteIds(local);
    const visitorId = getVisitorId();

    (async () => {
      if (!isLoggedIn) {
        // Một lần: báo lên server các tin khách đã lưu từ trước (để được tính vào thống kê)
        try {
          if (visitorId && !window.localStorage.getItem(BACKFILL_KEY)) {
            for (const id of local.filter(isServerId)) {
              if (cancelled) return;
              await saveListingAction(id, visitorId);
            }
            window.localStorage.setItem(BACKFILL_KEY, '1');
          }
        } catch {
          /* ignore */
        }
        if (!cancelled) setReady(true);
        return;
      }
      const server = await getSavedListingIdsAction();
      if (cancelled) return;
      if (server == null) {
        setReady(true);
        return;
      }
      // Tin đã lưu trên thiết bị mà tài khoản chưa có → chuyển lên tài khoản (server gỡ bản lưu khách trùng)
      const extra = local.filter((id) => isServerId(id) && !server.includes(id));
      const moved: string[] = [];
      for (const id of extra) {
        const res = await saveListingAction(id, visitorId);
        if (cancelled) return;
        if (res.ok) moved.push(id);
      }
      const merged = [...server, ...moved, ...local.filter((id) => !isServerId(id))];
      writeCache(merged);
      setFavoriteIds(merged);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn]);

  const toggleFavorite = useCallback((id: string) => {
    const had = idsRef.current.includes(id);
    setFavoriteIds((prev) => {
      const next = had ? prev.filter((x) => x !== id) : prev.includes(id) ? prev : [...prev, id];
      writeCache(next);
      return next;
    });
    // Tin mẫu / không có trong DB (id không phải số): chỉ giữ trên thiết bị
    if (isServerId(id)) {
      const visitorId = getVisitorId();
      void (had ? unsaveListingAction(id, visitorId) : saveListingAction(id, visitorId));
    }
  }, []);

  /** Bỏ lưu nhiều tin (xoá tin đã gỡ / xoá tất cả trong panel yêu thích) */
  const removeFavorites = useCallback((ids: string[]) => {
    const drop = new Set(ids);
    const present = idsRef.current.filter((id) => drop.has(id));
    if (present.length === 0) return;
    setFavoriteIds((prev) => {
      const next = prev.filter((id) => !drop.has(id));
      writeCache(next);
      return next;
    });
    const visitorId = getVisitorId();
    for (const id of present) if (isServerId(id)) void unsaveListingAction(id, visitorId);
  }, []);

  return { favoriteIds, favoritesReady: ready, toggleFavorite, removeFavorites };
}
