import type { Geometry } from 'geojson';
import { MA_DAT } from '@/lib/ma-dat';

/**
 * Tra cứu tờ thửa theo toạ độ — GET /v1/file-upload-layers/lookup?lat=&lng=[&year=][&limit=] của dịch vụ quy hoạch (4444).
 * Dịch vụ tìm tờ thửa (items_layer_polygon) chứa điểm, ưu tiên đúng năm yêu cầu rồi năm mới nhất.
 */
export const LOOKUP_LIMIT = 5;

export type ParcelOtherYear = {
  year: number | null;
  uploadCode: string | null;
  landCode: string | null;
  landName: string | null;
  areaM2: number | null;
};

export type ParcelLookup = {
  point: { lat: number; lng: number };
  requestedYear: number | null;
  /** tờ thửa ưu tiên nhất; null = không có tờ thửa nào chứa điểm */
  match: {
    landCode: string | null;
    landName: string | null;
    level: string | null;
    areaM2: number | null;
    perimeterM: number | null;
    properties: Record<string, unknown>;
    geometry: Geometry | null;
    file: string | null;
    year: number | null;
    uploadCode: string | null;
    /** dữ liệu sau sáp nhập (địa chỉ mới): lần upload gắn xã/phường mới */
    ssn: boolean;
  } | null;
  others: ParcelOtherYear[];
  totalMatches: number;
};

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** lần upload thuộc địa chỉ mới (SSN = sau sáp nhập): có tỉnh/xã mới, hoặc có vị trí build ssn = true */
function isSsn(up: Record<string, unknown>): boolean {
  if (str(up.provinceNewId)) return true;
  if (Array.isArray(up.wardNewId) && up.wardNewId.length) return true;
  return Array.isArray(up.buildLocations) && up.buildLocations.some((l) => rec(l).ssn === true);
}

/** Phản hồi `data` của API lookup → kiểu gọn; sai hình dạng thì null. */
export function parseLookup(raw: unknown): ParcelLookup | null {
  const r = rec(raw);
  const pt = rec(r.point);
  const lat = num(pt.lat);
  const lng = num(pt.lng);
  if (lat == null || lng == null) return null;

  let match: ParcelLookup['match'] = null;
  if (r.match && typeof r.match === 'object') {
    const m = rec(r.match);
    const p = rec(m.parcel);
    const item = rec(m.item);
    const up = rec(m.upload);
    const g = rec(p.geometry);
    match = {
      landCode: str(p.landCode),
      landName: str(p.landName),
      level: str(p.level),
      areaM2: num(p.areaM2),
      perimeterM: num(p.perimeterM),
      properties: rec(p.properties),
      geometry: typeof g.type === 'string' && g.coordinates !== undefined ? (g as unknown as Geometry) : null,
      file: str(item.filename),
      year: num(item.year) ?? num(up.year),
      uploadCode: str(up.code),
      ssn: isSsn(up),
    };
  }
  const others = (Array.isArray(r.others) ? r.others : []).map((o): ParcelOtherYear => {
    const x = rec(o);
    return {
      year: num(x.year),
      uploadCode: str(x.uploadCode),
      landCode: str(x.landCode),
      landName: str(x.landName),
      areaM2: num(x.areaM2),
    };
  });
  return {
    point: { lat, lng },
    requestedYear: num(r.requestedYear),
    match,
    others,
    totalMatches: num(r.totalMatches) ?? (match ? 1 + others.length : 0),
  };
}

/** Chỉ những thông tin panel cần hiển thị (mọi trường rỗng là null). */
export type ParcelView = {
  soTo: string | null;
  soThua: string | null;
  /** mã đất, vd. "ODT (Đất ở tại đô thị)" */
  landUse: string | null;
  areaM2: number | null;
  /** SSN → địa chỉ mới; còn lại → địa chỉ cũ (thiếu thì lấy loại còn lại) */
  address: string | null;
  /** dữ liệu TRƯỚC sáp nhập (TSN) mà có địa chỉ mới → hiện thêm địa chỉ SSN; dữ liệu SSN thì null */
  addressSsn: string | null;
  ssn: boolean;
};

const text = (v: unknown): string | null => {
  if (v == null || v === '') return null;
  return typeof v === 'object' ? JSON.stringify(v) : String(v);
};

const LAND_USE = new Map(MA_DAT.map((d) => [d.ma.toUpperCase(), d.name]));

/** "ODT" → "ODT (Đất ở tại đô thị)"; mã lạ giữ nguyên */
export const landUseLabel = (code: string): string => {
  const name = LAND_USE.get(code.trim().toUpperCase());
  return name ? `${code.trim()} (${name})` : code.trim();
};

/** 2 chữ số thập phân, vd. "200.00 m²" */
export const fmtArea = (m2: number) => `${m2.toFixed(2)} m²`;

export function parcelView(m: NonNullable<ParcelLookup['match']>): ParcelView {
  const p = m.properties;
  const newAddr = text(p.address_new);
  const oldAddr = text(p.address_old);
  const landUse = text(p.land_use_code);
  return {
    soTo: text(p.so_to),
    soThua: text(p.so_thua),
    landUse: landUse ? landUseLabel(landUse) : null,
    areaM2: m.areaM2 ?? num(p.area_m2),
    address: m.ssn ? (newAddr ?? oldAddr) : (oldAddr ?? newAddr),
    addressSsn: !m.ssn && newAddr && newAddr !== (oldAddr ?? newAddr) ? newAddr : null,
    ssn: m.ssn,
  };
}

/** Các năm có dữ liệu tại điểm tra cứu (năm của kết quả + năm khác), mới nhất trước. */
export function lookupYears(d: ParcelLookup): number[] {
  const ys = new Set<number>();
  if (d.match?.year != null) ys.add(d.match.year);
  for (const o of d.others) if (o.year != null) ys.add(o.year);
  return Array.from(ys).sort((a, b) => b - a);
}
