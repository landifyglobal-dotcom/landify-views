import {
  buildWardFullName,
  CAN_THO_WARDS_NEW,
  compareWardsByPriority,
} from '@/lib/can-tho-admin-units';
import { normalizeWardName } from '@/lib/ward-listing-counts';

export type CanThoWardProperties = {
  ma_xa?: string | null;
  ten_xa?: string | null;
  sap_nhap?: string | null;
  tru_so?: string | null;
  loai?: string | null;
  cap?: number | null;
  stt?: number | null;
  dtich_km2?: number | null;
  dan_so?: number | null;
  matdo_km2?: number | null;
  ma_tinh?: string | null;
  ten_tinh?: string | null;
};

export type CanThoWardFeature = {
  type: 'Feature';
  id?: string | number;
  properties: CanThoWardProperties;
  geometry: {
    type: string;
    coordinates: unknown;
  };
};

export type CanThoWardsFeatureCollection = {
  type: 'FeatureCollection';
  features: CanThoWardFeature[];
};

export type CanThoWardListItem = {
  code: string;
  name: string;
  fullName: string;
  type: string;
  province: string;
};

export type CanThoWardMapFocus = {
  code: string;
  name: string;
  fullName: string;
  center: { lat: number; lng: number };
  /** [west, south, east, north] */
  bbox: [number, number, number, number];
};

const FULLNAME_BY_CODE = new Map<string, string>(
  CAN_THO_WARDS_NEW.map((w) => [String(w.id), String(w.fullName)]),
);

export function wardFullNameByCode(code: string, name: string, type: string): string {
  return FULLNAME_BY_CODE.get(code) || buildWardFullName(name, type) || name;
}

export function listCanThoWards(
  fc: CanThoWardsFeatureCollection,
): CanThoWardListItem[] {
  const items = fc.features
    .map((f) => {
      const p = f.properties || {};
      const code = String(p.ma_xa || '').trim();
      const name = String(p.ten_xa || '').trim();
      const type = String(p.loai || '').trim();
      return {
        code,
        name,
        fullName: wardFullNameByCode(code, name, type),
        type,
        province: String(p.ten_tinh || 'Cần Thơ').trim(),
      };
    })
    .filter((item) => item.name);

  items.sort(compareWardsByPriority);
  return items;
}

/** Mã xã/phường (ma_xa) — 4–6 chữ số, trùng wardId trong DB. */
export function isWardMaCode(value: string): boolean {
  return /^\d{4,6}$/.test(String(value || '').trim());
}

/**
 * Chuẩn hóa tham số ?ward= (mã ma_xa, tên hoặc tên đầy đủ) → mã ma_xa.
 * Trả null nếu không khớp.
 */
export function resolveWardParamToCode(
  raw: string,
  extraWards?: CanThoWardListItem[],
): string | null {
  const v = String(raw || '').trim();
  if (!v || v === 'all') return null;

  const pools: Array<{ code: string; name: string; fullName: string }> = [];
  for (const w of CAN_THO_WARDS_NEW) {
    pools.push({ code: w.id, name: w.name, fullName: w.fullName || w.name });
  }
  for (const w of extraWards || []) {
    if (!pools.some((p) => p.code === w.code)) {
      pools.push({
        code: w.code,
        name: w.name,
        fullName: w.fullName || w.name,
      });
    }
  }

  if (isWardMaCode(v)) {
    const hit = pools.find((p) => p.code === v);
    return hit ? hit.code : v;
  }

  const norm = normalizeWardName(v);
  for (const w of pools) {
    if (w.name === v || w.fullName === v) return w.code;
    if (normalizeWardName(w.name) === norm) return w.code;
    if (normalizeWardName(w.fullName) === norm) return w.code;
  }
  return null;
}

export function wardLabelByCode(
  code: string,
  wards?: CanThoWardListItem[],
): string {
  const fromList = (wards || []).find((w) => w.code === code);
  if (fromList) {
    return fromList.fullName || fromList.name || code;
  }
  const fromStatic = CAN_THO_WARDS_NEW.find((w) => w.id === code);
  return fromStatic?.fullName || fromStatic?.name || code;
}
