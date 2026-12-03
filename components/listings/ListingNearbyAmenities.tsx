'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import {
  getNearbyPlacesAroundAction,
  type NearbyPlaceAroundItem,
} from '@/app/actions/nearby-places.actions';
import { useDetailAsyncLoading } from '@/components/loading/useDetailAsyncLoading';

type TabKey = 'school' | 'market' | 'restaurant' | 'park' | 'hospital';

type TabDef = {
  key: TabKey;
  label: string;
  match: (item: NearbyPlaceAroundItem) => boolean;
  icon: ReactNode;
};

function matchesNameOrIcon(item: NearbyPlaceAroundItem, re: RegExp) {
  return re.test(item.categoryName) || re.test(item.categoryIcon || '');
}

const TABS: TabDef[] = [
  {
    key: 'school',
    label: 'Trường học',
    match: (item) =>
      matchesNameOrIcon(
        item,
        /trường|học|đại học|cao đẳng|mầm non|tiểu học|thcs|thpt|giáo dục|university|school|college|preschool|primary|secondary|vocational|language|continuing|other/i,
      ),
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
        <path
          d="M3 10.5 12 5l9 5.5-9 5.5L3 10.5Z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M7 13v4.2c0 .8 2.2 2.3 5 2.3s5-1.5 5-2.3V13"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    key: 'market',
    label: 'Siêu thị',
    match: (item) =>
      matchesNameOrIcon(
        item,
        /siêu thị|chợ|cửa hàng|mall|supermarket|marketplace|convenience|shop/i,
      ),
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
        <path
          d="M3.5 5h2.2l1.3 9.2a1.8 1.8 0 001.8 1.5h8.4a1.8 1.8 0 001.8-1.5L20.5 8H7"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="10" cy="19" r="1.3" fill="currentColor" />
        <circle cx="17" cy="19" r="1.3" fill="currentColor" />
      </svg>
    ),
  },
  {
    key: 'restaurant',
    label: 'Nhà hàng',
    match: (item) =>
      matchesNameOrIcon(
        item,
        /nhà hàng|quán|restaurant|cafe|coffee|food|ăn uống|bar|eatery/i,
      ),
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
        <path
          d="M7 3v8M5 3v4.5a2 2 0 002 2V21M11 3v6M9.5 3v4a1.5 1.5 0 001.5 1.5V21"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M17 21V10.5a3.5 3.5 0 013.5-3.5H21V21"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    key: 'park',
    label: 'Công viên',
    match: (item) => matchesNameOrIcon(item, /công viên|park|leisure|green/i),
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
        <path
          d="M12 14c3.2 0 5.5-2.4 5.5-5.2S15.2 3.5 12 3.5 6.5 5.9 6.5 8.8 8.8 14 12 14Z"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M12 14v7M8 21h8"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    key: 'hospital',
    label: 'Bệnh viện',
    match: (item) =>
      matchesNameOrIcon(item, /bệnh viện|clinic|hospital|pharmacy|y tế|health/i),
    icon: (
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
        <path
          d="M5 21V5.5A1.5 1.5 0 016.5 4h11A1.5 1.5 0 0119 5.5V21"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M12 8v6M9 11h6"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
];

const RADIUS_OPTIONS = [1, 3, 5] as const;
type RadiusKm = (typeof RADIUS_OPTIONS)[number];

function formatDistance(km: number) {
  if (!Number.isFinite(km)) return '—';
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(2)} km`;
}

/** Giữ tab đang xem nếu còn dữ liệu, không thì chuyển sang tab đầu tiên có dữ liệu */
function pickTab(prev: TabKey, rows: NearbyPlaceAroundItem[]): TabKey {
  const prevTab = TABS.find((tab) => tab.key === prev);
  if (prevTab && rows.some((row) => prevTab.match(row))) return prev;
  const firstWithData = TABS.find((tab) => rows.some((row) => tab.match(row)));
  return firstWithData?.key ?? prev;
}

export function ListingNearbyAmenities({
  lat,
  lng,
  listingId,
  fallbackNearby = [],
  onActivePlacesChange,
  initialItems = null,
  initialRadiusKm = 3,
}: {
  lat: number;
  lng: number;
  listingId: string;
  fallbackNearby?: string[];
  onActivePlacesChange?: (places: NearbyPlaceAroundItem[], radiusKm: number) => void;
  /** Tiện ích lấy sẵn trên server cho `initialRadiusKm` — có thì không gọi lại khi mở trang */
  initialItems?: NearbyPlaceAroundItem[] | null;
  initialRadiusKm?: number;
}) {
  const startRadius = ([1, 3, 5] as number[]).includes(initialRadiusKm) ? (initialRadiusKm as RadiusKm) : 3;
  const [items, setItems] = useState<NearbyPlaceAroundItem[]>(initialItems ?? []);
  const [loading, setLoading] = useState(!initialItems);
  const [activeTab, setActiveTab] = useState<TabKey>(() => pickTab('school', initialItems ?? []));
  const [radiusKm, setRadiusKm] = useState<RadiusKm>(startRadius);
  const { track } = useDetailAsyncLoading();
  // Kết quả theo bán kính (gồm dữ liệu lấy sẵn) — đổi qua lại bán kính không gọi lại API
  const cacheRef = useRef(
    new Map<string, NearbyPlaceAroundItem[]>(initialItems ? [[`${listingId}:${startRadius}`, initialItems]] : []),
  );

  useEffect(() => {
    let cancelled = false;
    const key = `${listingId}:${radiusKm}`;
    const apply = (rows: NearbyPlaceAroundItem[]) => {
      setItems(rows);
      setActiveTab((prev) => pickTab(prev, rows));
    };
    const cached = cacheRef.current.get(key);
    if (cached) {
      apply(cached);
      setLoading(false);
      return;
    }
    setLoading(true);
    void track(async () => {
      try {
        const rows = await getNearbyPlacesAroundAction({
          lat,
          lng,
          radiusKm,
          limit: radiusKm <= 1 ? 40 : radiusKm <= 3 ? 60 : 80,
        });
        cacheRef.current.set(key, rows);
        if (cancelled) return;
        apply(rows);
      } finally {
        if (!cancelled) setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [lat, lng, listingId, radiusKm, track]);

  const filteredAll = useMemo(() => {
    const tab = TABS.find((t) => t.key === activeTab);
    if (!tab) return [];
    return items.filter((item) => tab.match(item));
  }, [activeTab, items]);

  useEffect(() => {
    onActivePlacesChange?.(filteredAll, radiusKm);
  }, [filteredAll, radiusKm, onActivePlacesChange]);

  const tabCounts = useMemo(() => {
    const counts: Record<TabKey, number> = {
      school: 0,
      market: 0,
      restaurant: 0,
      park: 0,
      hospital: 0,
    };
    for (const tab of TABS) {
      counts[tab.key] = items.filter((item) => tab.match(item)).length;
    }
    return counts;
  }, [items]);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_2px_14px_rgba(15,23,42,0.04)] sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="detail-h2">
          Tiện ích xung quanh
        </h2>
        <div
          className="inline-flex rounded-xl bg-slate-100 p-0.5"
          role="group"
          aria-label="Phạm vi tìm kiếm"
        >
          {RADIUS_OPTIONS.map((km) => {
            const active = radiusKm === km;
            return (
              <button
                key={km}
                type="button"
                onClick={() => setRadiusKm(km)}
                className={`rounded-[10px] px-2.5 py-1.5 text-xs font-semibold tabular-nums transition ${
                  active
                    ? 'bg-landifi-yellow text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {km} km
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                active
                  ? 'bg-landifi-yellow text-slate-900'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
              }`}
            >
              <span className={active ? 'text-slate-900' : 'text-slate-500'}>{tab.icon}</span>
              {tab.label}
              {!loading && tabCounts[tab.key] > 0 ? (
                <span
                  className={`rounded-full px-1.5 text-[10px] font-bold tabular-nums ${
                    active ? 'bg-black/10 text-slate-800' : 'bg-white text-slate-500'
                  }`}
                >
                  {tabCounts[tab.key]}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
            ))}
          </div>
        ) : filteredAll.length > 0 ? (
          <div
            className="max-h-[calc(6*3.625rem+5*0.5rem)] space-y-2 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin]"
            role="list"
            aria-label={`Danh sách ${TABS.find((t) => t.key === activeTab)?.label || 'tiện ích'}`}
          >
            {filteredAll.map((item) => (
              <div
                key={item.id}
                role="listitem"
                className="flex min-h-[3.625rem] items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="none" aria-hidden>
                      <path
                        d="M12 21s6.5-5.4 6.5-10.2A6.5 6.5 0 0012 4.3a6.5 6.5 0 00-6.5 6.5C5.5 15.6 12 21 12 21Z"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <circle cx="12" cy="10.8" r="2" stroke="currentColor" strokeWidth="1.6" />
                    </svg>
                    <span className="truncate">
                      {item.address?.trim() || 'Địa chỉ không xác định'}
                    </span>
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-slate-200/80 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-slate-700">
                  {formatDistance(item.distanceKm)}
                </span>
              </div>
            ))}
          </div>
        ) : items.length > 0 ? (
          <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">
            Không có {TABS.find((t) => t.key === activeTab)?.label.toLowerCase()} trong bán kính{' '}
            {radiusKm} km.
          </p>
        ) : fallbackNearby.length > 0 ? (
          <ul className="max-h-[calc(6*3.625rem+5*0.5rem)] space-y-2 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin]">
            {fallbackNearby.map((item) => (
              <li
                key={item}
                className="flex min-h-[3.625rem] items-start gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-landifi-yellow" />
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">
            Chưa có tiện ích xung quanh trong bán kính {radiusKm} km.
          </p>
        )}
      </div>
    </section>
  );
}
