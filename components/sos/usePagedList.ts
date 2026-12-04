'use client';

import {
  getSupportContactsPageAction,
  type SupportContactsPage,
  type SupportContactsPageQuery,
} from '@/app/actions/support-contacts.actions';
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { distanceKm, hasCoords, type LocatedContact } from './emergency-markers';
import type { EmergencyLayer, EmergencyRow } from './useEmergencyLayer';

export const LIST_PAGE_SIZE = 10;

export type PagedContact = SupportContactsPage['items'][number];

/** Điều kiện lọc của danh sách (không gồm trang) — đổi điều kiện → tải lại từ trang 1 */
export type PagedListQuery = Omit<SupportContactsPageQuery, 'page' | 'limit'>;

/**
 * Danh sách phân trang phía máy chủ: mỗi lần chỉ tải `pageSize` đơn vị (GET /support-contacts/page).
 * Lướt tới gần cuối khung cuộn `rootRef` mới tải trang kế và nối vào. Đổi bộ lọc / từ khoá / vị trí
 * → bỏ dữ liệu cũ, tải lại trang 1. Bỏ qua phản hồi của yêu cầu cũ (đổi lọc khi đang tải).
 */
export function usePagedList({
  query,
  rootRef,
  enabled = true,
  pageSize = LIST_PAGE_SIZE,
  scrollTopOnReset = true,
}: {
  query: PagedListQuery;
  rootRef: RefObject<HTMLElement>;
  enabled?: boolean;
  pageSize?: number;
  /** false khi phía trên danh sách còn phần điều khiển (công tắc loại) cùng khung cuộn */
  scrollTopOnReset?: boolean;
}) {
  const [items, setItems] = useState<PagedContact[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentinel, setSentinel] = useState<HTMLElement | null>(null);

  const key = JSON.stringify(query);
  const keyRef = useRef(key);
  keyRef.current = key;
  const queryRef = useRef(query);
  queryRef.current = query;
  const reqRef = useRef(0);
  const loadingRef = useRef(false);

  const load = useCallback(
    async (nextPage: number) => {
      const id = ++reqRef.current;
      const forKey = keyRef.current;
      loadingRef.current = true;
      setLoading(true);
      setError(null);
      let res: SupportContactsPage;
      try {
        res = await getSupportContactsPageAction({ ...queryRef.current, page: nextPage, limit: pageSize });
      } catch {
        res = { items: [], total: 0, page: nextPage, limit: pageSize, error: 'Không kết nối được máy chủ.' };
      }
      // Bộ lọc đã đổi / có yêu cầu mới hơn → bỏ kết quả này
      if (id !== reqRef.current || forKey !== keyRef.current) return;
      loadingRef.current = false;
      setLoading(false);
      if (res.error) {
        setError(res.error);
        return;
      }
      setTotal(res.total);
      setPage(nextPage);
      setItems((prev) => {
        if (nextPage === 1) return res.items;
        // Dữ liệu có thể đổi giữa 2 lần tải → bỏ trùng theo id
        const seen = new Set(prev.map((c) => c.id));
        return [...prev, ...res.items.filter((c) => !seen.has(c.id))];
      });
    },
    [pageSize],
  );

  // Đổi điều kiện lọc → trang 1
  useEffect(() => {
    if (!enabled) return;
    setItems([]);
    setTotal(0);
    setPage(0);
    if (scrollTopOnReset) rootRef.current?.scrollTo({ top: 0 });
    void load(1);
  }, [key, enabled, load, rootRef, scrollTopOnReset]);

  const hasMore = page > 0 && items.length < total;

  // Mốc cuối danh sách lọt vào khung cuộn → tải trang kế. Quan sát lại sau mỗi trang: nếu mốc vẫn
  // trong khung (danh sách ngắn hơn khung) thì tải tiếp. Lỗi → dừng, chờ người dùng bấm "Thử lại".
  useEffect(() => {
    const root = rootRef.current;
    if (!sentinel || !root || !hasMore || loading || error) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !loadingRef.current) void load(page + 1);
      },
      { root, rootMargin: '0px 0px 160px 0px' },
    );
    io.observe(sentinel);
    return () => io.disconnect();
  }, [sentinel, rootRef, hasMore, loading, error, page, load]);

  const sentinelRef = useCallback((el: HTMLElement | null) => setSentinel(el), []);
  const retry = useCallback(() => void load(page > 0 ? page + 1 : 1), [load, page]);

  return { items, total, loading, error, hasMore, loaded: page > 0, sentinelRef, retry };
}

export function useDebouncedValue<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * Danh sách panel bản đồ (khẩn cấp / dịch vụ công) từ API phân trang, theo bộ lọc của lớp bản đồ:
 * loại đang chọn, từ khoá (trễ 300ms), vị trí người dùng (sắp theo khoảng cách).
 * Điểm đang chọn trên bản đồ mà chưa nằm trong các trang đã tải → `pinned` (ghim đầu danh sách).
 */
export function useMapPanelList(
  layer: Pick<EmergencyLayer, 'q' | 'me' | 'visible' | 'selectedId'>,
  {
    typeIds,
    rootRef,
    scrollTopOnReset,
  }: { typeIds: number[] | undefined; rootRef: RefObject<HTMLElement>; scrollTopOnReset?: boolean },
) {
  const { me, visible, selectedId } = layer;
  const q = useDebouncedValue(layer.q.trim(), 300);
  const lat = me ? Math.round(me.lat * 1e5) / 1e5 : null;
  const lng = me ? Math.round(me.lng * 1e5) / 1e5 : null;
  const typeKey = typeIds ? [...typeIds].sort((a, b) => a - b).join(',') : '*';
  const query = useMemo<PagedListQuery>(
    () => ({
      typeIds: typeKey === '*' ? undefined : typeKey ? typeKey.split(',').map(Number) : [],
      q,
      lat,
      lng,
    }),
    [typeKey, q, lat, lng],
  );
  const paged = usePagedList({ query, rootRef, scrollTopOnReset });

  const rows = useMemo<EmergencyRow[]>(
    () =>
      paged.items
        .filter((c): c is PagedContact & LocatedContact => hasCoords(c))
        .map((c) => ({
          c,
          dist: typeof c.distanceKm === 'number' ? c.distanceKm : me ? distanceKm(me, c) : null,
        })),
    [paged.items, me],
  );
  const pinned =
    selectedId !== null && !rows.some((r) => r.c.id === selectedId)
      ? (visible.find((r) => r.c.id === selectedId) ?? null)
      : null;

  return { paged, rows, pinned };
}
