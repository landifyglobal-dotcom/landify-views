import { promises as fs } from 'fs';
import path from 'path';
import {
  wardFullNameByCode,
  type CanThoWardListItem,
  type CanThoWardMapFocus,
  type CanThoWardsFeatureCollection,
} from '@/lib/cantho-wards-geo-shared';

export type {
  CanThoWardFeature,
  CanThoWardListItem,
  CanThoWardMapFocus,
  CanThoWardProperties,
  CanThoWardsFeatureCollection,
} from '@/lib/cantho-wards-geo-shared';

export {
  isWardMaCode,
  listCanThoWards,
  resolveWardParamToCode,
  wardLabelByCode,
} from '@/lib/cantho-wards-geo-shared';

const DATA_PATH = path.join(
  process.cwd(),
  'data',
  'geo',
  'xa_phuong_cantho.geojson',
);

let cachedRaw: CanThoWardsFeatureCollection | null = null;

export async function readCanThoWardsGeoJson(): Promise<CanThoWardsFeatureCollection> {
  if (cachedRaw) return cachedRaw;
  const raw = await fs.readFile(DATA_PATH, 'utf8');
  const parsed = JSON.parse(raw) as CanThoWardsFeatureCollection;
  if (parsed?.type !== 'FeatureCollection' || !Array.isArray(parsed.features)) {
    throw new Error('Invalid wards GeoJSON');
  }
  cachedRaw = parsed;
  return cachedRaw;
}

/** Tìm xã/phường chứa điểm (lat/lng WGS84) — cùng GeoJSON với bản đồ. */
export async function findCanThoWardAtPoint(
  lat: number,
  lng: number,
): Promise<CanThoWardListItem | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const { booleanPointInPolygon, point } = await import('@turf/turf');
  const fc = await readCanThoWardsGeoJson();
  const pt = point([lng, lat]);

  for (const feature of fc.features) {
    const geom = feature.geometry;
    if (!geom || (geom.type !== 'Polygon' && geom.type !== 'MultiPolygon')) {
      continue;
    }
    try {
      if (booleanPointInPolygon(pt, feature as never)) {
        const p = feature.properties || {};
        const code = String(p.ma_xa || '').trim();
        const name = String(p.ten_xa || '').trim();
        const type = String(p.loai || '').trim();
        if (!code || !name) return null;
        return {
          code,
          name,
          fullName: wardFullNameByCode(code, name, type),
          type,
          province: String(p.ten_tinh || 'Cần Thơ').trim(),
        };
      }
    } catch {
      // bỏ qua geometry lỗi
    }
  }

  return null;
}

/** Tâm + bbox xã/phường theo mã ma_xa — zoom map khi chọn dropdown. */
export async function findCanThoWardMapFocus(
  code: string,
): Promise<CanThoWardMapFocus | null> {
  const wardCode = String(code || '').trim();
  if (!wardCode) return null;

  const { bbox: turfBbox, centroid } = await import('@turf/turf');
  const fc = await readCanThoWardsGeoJson();
  const feature = fc.features.find(
    (f) => String(f.properties?.ma_xa || '').trim() === wardCode,
  );
  if (!feature?.geometry) return null;
  if (
    feature.geometry.type !== 'Polygon' &&
    feature.geometry.type !== 'MultiPolygon'
  ) {
    return null;
  }

  try {
    const box = turfBbox(feature as never) as [number, number, number, number];
    const c = centroid(feature as never);
    const [lng, lat] = c.geometry.coordinates;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

    const p = feature.properties || {};
    const name = String(p.ten_xa || '').trim();
    const type = String(p.loai || '').trim();
    return {
      code: wardCode,
      name,
      fullName: wardFullNameByCode(wardCode, name, type),
      center: { lat, lng },
      bbox: box,
    };
  } catch {
    return null;
  }
}
