import { booleanPointInPolygon, point } from '@turf/turf';
import type { Feature, FeatureCollection, MultiPolygon, Polygon } from 'geojson';
import type { CanThoWardFeature, CanThoWardsFeatureCollection } from '@/lib/cantho-wards-geo-shared';

export type ListingPointForWardCount = {
  lat?: number | null;
  lng?: number | null;
  ward?: string | null;
  /** Mã xã/phường (ma_xa / wardId DB) */
  wardId?: string | number | null;
};

export type WardWithListingCount = CanThoWardFeature & {
  properties: CanThoWardFeature['properties'] & {
    listing_count: number;
  };
};

export type WardsListingCountsFeatureCollection = Omit<FeatureCollection, 'features'> & {
  features: WardWithListingCount[];
  max_count: number;
  total_listings: number;
};

export function normalizeWardName(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/^(phuong|xa|thi tran)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function asPolygonFeature(
  feature: CanThoWardFeature,
): Feature<Polygon | MultiPolygon> | null {
  const geom = feature.geometry;
  if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) {
    return null;
  }
  return feature as Feature<Polygon | MultiPolygon>;
}

/** Gán tin đăng vào xã/phường: ưu tiên wardId (ma_xa), rồi tên ward, thiếu thì point-in-polygon. */
export function buildWardsListingCounts(
  wards: CanThoWardsFeatureCollection,
  listings: ListingPointForWardCount[],
): WardsListingCountsFeatureCollection {
  const counts = new Map<string, number>();
  const nameByCode = new Map<string, string>();
  for (const f of wards.features) {
    const code = String(f.properties?.ma_xa || '').trim();
    const name = String(f.properties?.ten_xa || '').trim();
    if (code) {
      counts.set(code, 0);
      if (name) nameByCode.set(code, name);
    }
  }

  const byNorm = new Map<string, string>();
  for (const [code, name] of nameByCode) {
    byNorm.set(normalizeWardName(name), code);
  }

  const polygonCache = wards.features
    .map((f) => {
      const code = String(f.properties?.ma_xa || '').trim();
      const poly = asPolygonFeature(f);
      return code && poly ? { code, poly } : null;
    })
    .filter(Boolean) as Array<{ code: string; poly: Feature<Polygon | MultiPolygon> }>;

  let matched = 0;

  for (const listing of listings) {
    let wardCode: string | null = null;
    const rawId = String(listing.wardId ?? '').trim();
    if (rawId && counts.has(rawId)) {
      wardCode = rawId;
    }

    if (!wardCode) {
      const rawWard = String(listing.ward || '').trim();
      if (rawWard) {
        const hit = byNorm.get(normalizeWardName(rawWard));
        if (hit) wardCode = hit;
      }
    }

    if (!wardCode) {
      const lat = Number(listing.lat);
      const lng = Number(listing.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const pt = point([lng, lat]);
        for (const { code, poly } of polygonCache) {
          try {
            if (booleanPointInPolygon(pt, poly)) {
              wardCode = code;
              break;
            }
          } catch {
            // bỏ qua geometry lỗi
          }
        }
      }
    }

    if (!wardCode || !counts.has(wardCode)) continue;
    counts.set(wardCode, (counts.get(wardCode) || 0) + 1);
    matched += 1;
  }

  let maxCount = 0;
  const features: WardWithListingCount[] = wards.features.map((f) => {
    const code = String(f.properties?.ma_xa || '').trim();
    const listing_count = counts.get(code) || 0;
    if (listing_count > maxCount) maxCount = listing_count;
    return {
      ...f,
      properties: {
        ...f.properties,
        listing_count,
      },
    };
  });

  return {
    type: 'FeatureCollection',
    features,
    max_count: maxCount,
    total_listings: matched,
  };
}
