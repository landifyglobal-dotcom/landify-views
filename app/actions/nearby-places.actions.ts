'use server';
import { unstable_cache } from 'next/cache';
import { nestFetch } from '@/lib/server/nest-fetch';

import { getNestApiBaseUrl } from '@/lib/nest-api';
import {
  MAP_NEARBY_PLACES_CACHE_TAG,
  MAP_NEARBY_PLACES_REVALIDATE_SEC,
  type MapNearbyPlace,
} from '@/lib/map-nearby-places';

const API = `${getNestApiBaseUrl()}/nearby-places`;

export type { MapNearbyPlace } from '@/lib/map-nearby-places';

type NestPlaceCategory = {
  id?: number;
  name?: string | null;
  icon?: string | null;
};

type NestNearbyPlace = {
  id?: string | number;
  name?: string | null;
  address?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  category?: NestPlaceCategory | null;
};

type NestNearbyPlacesPage = {
  items?: NestNearbyPlace[];
  total?: number;
  page?: number;
  limit?: number;
  totalPages?: number;
};

function toMapPlace(row: NestNearbyPlace): MapNearbyPlace | null {
  const lat = Number(row.latitude);
  const lng = Number(row.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) < 1e-4 || Math.abs(lng) < 1e-4) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;

  const name = String(row.name || '').trim();
  if (!name) return null;

  // Chỉ trường bản đồ dùng; toạ độ 6 chữ số thập phân (~10 cm) — payload trang /maps gọn hơn
  return {
    id: String(row.id ?? `${lat},${lng},${name}`),
    name,
    kind: String(row.category?.name || 'Tiện ích').trim() || 'Tiện ích',
    lat: Math.round(lat * 1e6) / 1e6,
    lng: Math.round(lng * 1e6) / 1e6,
  };
}

async function fetchMapPlacesPage(page: number, pageSize: number): Promise<NestNearbyPlacesPage> {
  const qs = new URLSearchParams({ page: String(page), limit: String(pageSize) });
  const res = await nestFetch(`${API}?${qs}`, { cache: 'no-store' });
  // Lỗi → throw để unstable_cache KHÔNG lưu danh sách rỗng / thiếu trang
  if (!res.ok) throw new Error(`nearby-places page ${page}: HTTP ${res.status}`);
  return (await res.json()) as NestNearbyPlacesPage;
}

const toMapPlaces = (page: NestNearbyPlacesPage) =>
  (page.items || []).map(toMapPlace).filter((item): item is MapNearbyPlace => item != null);

/**
 * Gom mọi trang tiện ích (Nest @Max(100)/trang) — cache phía server MAP_NEARBY_PLACES_REVALIDATE_SEC giây
 * (khoá theo maxItems), xoá cache ngay khi admin sửa tiện ích (revalidateTag). Mở /maps không còn gọi
 * lại cả chục trang API mỗi lần.
 */
const loadMapPlacesCached = unstable_cache(
  async (maxItems: number): Promise<MapNearbyPlace[]> => {
    const pageSize = 100;
    const first = await fetchMapPlacesPage(1, pageSize);
    const totalPages = Math.max(1, Number(first.totalPages) || 1);
    const pagesNeeded = Math.min(totalPages, Math.ceil(maxItems / pageSize));
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, pagesNeeded - 1) }, (_, i) => fetchMapPlacesPage(i + 2, pageSize)),
    );
    return [first, ...rest].flatMap(toMapPlaces).slice(0, maxItems);
  },
  ['map-nearby-places-v1'],
  { revalidate: MAP_NEARBY_PLACES_REVALIDATE_SEC, tags: [MAP_NEARBY_PLACES_CACHE_TAG] },
);

/** Địa điểm tiện ích (nearby-places) cho bản đồ — mặc định tối đa 2000. Lỗi API → [] (không cache). */
export async function getPublicNearbyPlacesForMap(opts?: { maxItems?: number }): Promise<MapNearbyPlace[]> {
  const maxItems = Math.min(2000, Math.max(1, opts?.maxItems ?? 2000));
  try {
    return await loadMapPlacesCached(maxItems);
  } catch (err) {
    console.error('[map] Tải tiện ích cho bản đồ thất bại', err);
    return [];
  }
}

export type NearbyPlaceAroundItem = {
  id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  distanceKm: number;
  categoryId: number | null;
  categoryName: string;
  categoryIcon: string | null;
};

/** Địa điểm quanh 1 tin đăng (tính khoảng cách). */
export async function getNearbyPlacesAroundAction(opts: {
  lat: number;
  lng: number;
  radiusKm?: number;
  limit?: number;
}): Promise<NearbyPlaceAroundItem[]> {
  const lat = Number(opts.lat);
  const lng = Number(opts.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

  const qs = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radiusKm: String(opts.radiusKm ?? 5),
    limit: String(opts.limit ?? 60),
  });

  try {
    const response = await nestFetch(`${API}/around?${qs}`, { cache: 'no-store' });
    if (!response.ok) return [];
    const data = (await response.json()) as {
      items?: Array<{
        id?: string | number;
        name?: string | null;
        address?: string | null;
        latitude?: number | null;
        longitude?: number | null;
        distanceKm?: number | null;
        categoryId?: number | null;
        category?: { name?: string | null; icon?: string | null } | null;
      }>;
    };
    return (data.items || [])
      .map((row) => {
        const name = String(row.name || '').trim();
        if (!name) return null;
        const distanceKm = Number(row.distanceKm);
        return {
          id: String(row.id ?? name),
          name,
          address: row.address ? String(row.address).trim() : null,
          lat: Number(row.latitude) || 0,
          lng: Number(row.longitude) || 0,
          distanceKm: Number.isFinite(distanceKm) ? distanceKm : 0,
          categoryId: row.categoryId ?? null,
          categoryName:
            String(row.category?.name || 'Tiện ích').trim() || 'Tiện ích',
          categoryIcon: row.category?.icon ? String(row.category.icon) : null,
        } satisfies NearbyPlaceAroundItem;
      })
      .filter((item): item is NearbyPlaceAroundItem => item != null);
  } catch {
    return [];
  }
}
